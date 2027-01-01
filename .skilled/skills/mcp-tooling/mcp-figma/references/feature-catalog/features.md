---
title: "mcp-figma: Render and create"
description: "Feature catalog for the render and create category of the mcp-figma skill."
version: 1.0.5.0
importance_tier: "important"
contextType: "general"
trigger_phrases:
  - "figma render jsx"
  - "figma create frame"
  - "figma authoring"
  - "figma variants"
  - "figma eval raw run"
---

# mcp-figma: Render and create

[All features](feature-catalog.md) · [Render and create](#render-and-create) · [Connect and daemon](#connect-and-daemon) · [Inspect](#inspect) · [Design-system extract and import](#design-system-extract-and-import) · [Tokens and variables](#tokens-and-variables) · [Export](#export) · [A11y and analysis](#a11y-and-analysis) · [Optional MCP context](#optional-mcp-context)

---

## Render and create

Use this to author content in the Figma document. It renders JSX-described nodes, creates frames, icons, images and primitives, lays out, duplicates, converts nodes to components and generates variants and combos. This is the write direction and every verb here is gated.

**Example:** `figma-ds-cli render '<Frame bg="var:card"><Text>Hello</Text></Frame>' --verify`

### How it works

- Every verb here changes the document and is MUTATING, with an ARBITRARY subset for `eval`/`raw`/`run`.
- `arrange` is the exception. The installed binary's own `--help` labels it DESTRUCTIVE because it repositions ALL top-level frames with no per-frame target.
- A typical caller proposes an authoring action. The agent describes the effect and a rollback, confirms an explicit target, then the verb runs.

#### Render and create primitives

- `figma-ds-cli render <jsx>` renders a JSX-described node into the document.
- `figma-ds-cli render-batch <source>` renders multiple nodes in one pass.
- The create primitives are `figma-ds-cli create frame|icon|image|rect|ellipse|text|line|component|group|autolayout ...`, all subcommands of `create`, as the installed `figma-ds-cli 1.2.0 create --help` lists them.

#### Layout, transform and generation

- `figma-ds-cli set <prop> <value>` sets a property (fill and others, supports `var:name`).
- `figma-ds-cli sizing|padding|gap|align <node> ...` adjusts sizing, padding, gap and alignment.
- `figma-ds-cli unstack [-g] [--dry-run]` spreads overlapping nodes with a read-only preview and is MUTATING.
- `figma-ds-cli arrange [-g] [-c]` rearranges ALL top-level frames on canvas and is DESTRUCTIVE. Confirm, name an explicit scope and state a rollback. Prefer `unstack` for a bounded overlap fix.
- `arrange` sorts all top-level frames alphabetically.
- `figma-ds-cli duplicate <node>` duplicates a node.
- `figma-ds-cli node to-component <node>` converts a node into a component.
- `figma-ds-cli variants|sizes|combos ... [--dry-run]` generates component variants, sizes or combos.
- `figma-ds-cli shadcn add <component>` adds shadcn primitives.
- `figma-ds-cli screenshot-url | recreate-url <url>` captures or recreates a design from a URL.
- All of these except `arrange` are MUTATING.

#### Arbitrary execution

- `figma-ds-cli eval|raw|run ...` runs arbitrary code or commands and can do anything. It is tagged ARBITRARY, so treat it as mutating and review the code or command before running it.

### Limits

- `arrange` has no `--dry-run` and needs the destructive confirm + rollback ceremony instead. The `--dry-run` forms of unstack, use and combos are read-only previews.
- `eval` bypasses positioning, so prefer `render`/`render-batch` over `eval` for visual nodes.

### Source

| File | Type | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Document | Render, create, layout and generation verb surface |
| `references/tool-surface.md` | Document | MUTATING, DESTRUCTIVE and ARBITRARY gating taxonomy |
| `manual-testing-playbook/safety-gate/destructive-verb-refused.md` | Playbook | Proves the shared gate refuses an unconfirmed destructive verb, by negative control |

### Related

- [Design-system extract and import](#design-system-extract-and-import) covers import, the other gated write verb
- [Tokens and variables](#tokens-and-variables) covers token authoring and the destructive bulk deletes

---

## Connect and daemon

Use this to bring up and maintain the link between the terminal and Figma Desktop. Safe plugin mode is the default and applies no patch. The yolo patch that edits Figma's `app.asar` is gated behind explicit consent and a stated rollback.

**Example:** `figma-ds-cli connect --safe`

### How it works

- The connection drives Figma Desktop (open with a file) with no Figma API key, over a local HTTP daemon. This connection is the foundation every other capability depends on.
- A typical caller connects once with `connect --safe`, then checks daemon health read-only before any read or gated write.
- The failure modes this area guards against are a blind yolo patch and a leaked daemon token.

#### Safe connect, yolo connect and unpatch

- Safe connect (`figma-ds-cli connect --safe`) runs the FigCli plugin bridge with no patch. Import `plugin/manifest.json` once, then keep `Plugins → Development → FigCli` open in Figma. This is the default path.
- The yolo connect (`figma-ds-cli connect`) patches Figma's `app.asar`, codesigns the bundle and opens CDP port 9222. It is MUTATING at the app level and is reached only behind explicit consent plus a stated rollback.
- The rollback is `figma-ds-cli unpatch`, which restores the original `app.asar` string.
- Safe connect and unpatch are MUTATING at the app level, like the yolo connect.

#### Daemon model and health

- The daemon is a local HTTP server on `127.0.0.1:3456` (not a Unix socket), authed with `X-Daemon-Token` from `~/.figma-ds-cli/.daemon-token` and idle around 60 minutes.
- The status and diagnose verbs (`figma-ds-cli status`, `figma-ds-cli diagnose`, `figma-ds-cli daemon status [--debug]`, `figma-ds-cli daemon diagnose`) are read-only. They report health and cause without changing app or daemon state.
- The start, stop, restart and reconnect verbs (`figma-ds-cli daemon start [--force] | stop | restart`, `figma-ds-cli daemon reconnect`) change daemon state and are MUTATING at the app level.
- Daemon status reports whether the token is present, and `figma-ds-cli daemon reconnect` re-establishes the Desktop link without a full restart.
- `init-agent` (`figma-ds-cli init-agent [--tool <agent>] [--force]`) writes `AGENTS.md` and an editor rules file into the repo. It is off by default and is never run as part of normal connect flow.
- init-agent is MUTATING at the app level.

### Limits

- The agent never falls back from safe to yolo without consent.
- For an "Unauthorized" result the recovery is diagnose then restart, never token deletion. The token is never printed into output.
- The daemon is not reboot-persistent.

### Source

| File | Type | Role |
|---|---|---|
| `references/mcp-wiring.md` | Document | Connect modes, daemon model and the safe-vs-yolo gate |
| `references/figma-cli-reference.md` | Document | Connect, daemon and init-agent verb surface |
| `scripts/connect-safe.sh` | Code | Safe plugin-bridge connect helper |
| `scripts/connect-yolo.sh` | Code | Gated yolo patch helper (consent-only) |
| `scripts/unpatch.sh` | Code | Rollback that restores the original `app.asar` |
| `scripts/daemon.sh` | Code | Daemon status/health helper |
| `manual-testing-playbook/detection-setup/safe-connect.md` | Playbook | Proves safe connect runs the plugin bridge with no patch and yolo stays consent-gated |
| `manual-testing-playbook/daemon-health/daemon-status-diagnose.md` | Playbook | Proves the daemon health verbs are read-only and the token stays out of output |
| `.skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook/detection-setup/figma-desktop-required.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook/detection-setup/binary-detection.md` | Playbook | Scenario that names this feature |

### Related

- [Inspect](#inspect) covers the read-only verbs that run after a connection is up
- [Optional MCP context](#optional-mcp-context) covers the opt-in Code Mode path that does not depend on the CLI daemon

---

## Inspect

Use this to read the live Figma document without changing it. List or find nodes, get a node's properties, or walk the tree before you author anything. These verbs are the safe default and the input to design work and to any later gated verb.

**Example:** `figma-ds-cli find "Button" -t FRAME -l 20`

### How it works

#### Nodes and structure

- `figma-ds-cli find <query>` locates nodes matching a query.
- `figma-ds-cli get <node>` returns a node's properties.
- `figma-ds-cli inspect <node>` returns a node's full property set.
- `figma-ds-cli node tree [<node>]` prints the node hierarchy.
- `figma-ds-cli node bindings <node>` lists the variable bindings on a node.

#### Canvas, specs and tokens

- `figma-ds-cli canvas info | next` reports canvas state or the next placement slot.
- `figma-ds-cli spec [<node>]` emits a node or document spec.
- `figma-ds-cli files` lists the known files in the session.
- `figma-ds-cli slot list <component>` lists component slots.
- `figma-ds-cli bind list` lists existing variable bindings.

### Limits

- Every verb here is READ-ONLY against the Figma document, so these verbs run without a confirmation gate.
- They still require a live Desktop session and an established connection.

### Source

| File | Type | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Document | Inspect verb surface and read-only classification |
| `references/tool-surface.md` | Document | READ-ONLY gating taxonomy for the inspect verbs |
| `manual-testing-playbook/read-only/read-only-inspect.md` | Playbook | Proves an inspect verb returns structure without changing the document |
| `.skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook/figma-to-code/token-drift.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook/figma-to-code/node-to-token-markup.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook/figma-to-code/check-built-screen.md` | Playbook | Scenario that names this feature |

### Related

- [Connect and daemon](#connect-and-daemon) covers the connection inspect depends on
- [Export](#export) covers writing read-only assets out to explicit paths

---

## Design-system extract and import

Use this to move a design system out of Figma read-only, or into Figma behind a gate. Extract feeds a measured Style Reference (extracted design tokens) via `sk-design-md-generator`. Import changes the document and is gated.

**Example:** `figma-ds-cli extract design-system.md`

### How it works

- A typical caller extracts a `DESIGN.md` to ground later work, or imports an existing token source to populate Figma collections.
- `figma-ds-cli extract [output] [--pages --sections --selection --split/--no-split]` reads the design system and produces a `DESIGN.md` with 11 sections, including a machine-readable `design-tokens` JSON block.
- Very large structure auto-splits into a `DESIGN-structure/` folder, so callers handle multi-file output.
- `figma-ds-cli import <source> [-c <collection> --save --type <tailwind|css|tokens|storybook|designmd> --print-context]` ingests a Tailwind config, CSS variables, a W3C / Style-Dictionary `tokens.json`, or a Storybook source and writes the result into Figma collections.
- Import changes the document, so it is MUTATING and runs only behind confirmation with an explicit target.

### Limits

- Extract does not change the document, but it writes a file, so it requires an explicit output path and must not silently overwrite an existing file.

### Source

| File | Type | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Document | Extract and import verb surface and flags |
| `references/tool-surface.md` | Document | Gating taxonomy for extract (READ-ONLY with explicit output) and import (MUTATING) |
| `manual-testing-playbook/read-only/read-only-export.md` | Playbook | Proves the explicit output path and no-overwrite rule that also governs extract |

### Related

- [Inspect](#inspect) covers the read-only inspect verbs that precede extract
- [Render and create](#render-and-create) covers the gated authoring verbs that import joins

---

## Tokens and variables

Use this to manage Figma variables and collections, bind `var:name` references and visualize tokens. A typical caller lists variables read-only, then creates or binds tokens behind a gate.

**Example:** `figma-ds-cli var create primary -c brand -t COLOR -v "#3b82f6"`

### How it works

- Reads and binds are read-only or gated. Create, bind, set, rename and visualize change the document. Bulk deletes are destructive.
- Token binding uses `var:name` (for example `bg="var:card"`), `var:collection:name` to pin a collection, or `render --collection <name>`.

#### Read and bind

- `figma-ds-cli var list | var find <q> | collections list` lists variables or collections, or finds a variable. `figma-ds-cli tokens overlap` reports overlapping or conflicting tokens. Both are READ-ONLY.
- `figma-ds-cli var bind <node> <prop> <var> | bind <node> <var>` binds a variable to a node property and is MUTATING.

#### Author tokens

- `figma-ds-cli var create <name> -c collection -t type [-v value]` creates a variable. Collection and type are required. `-t` is one of `COLOR`, `FLOAT`, `STRING` or `BOOLEAN`. The initial value is optional.
- `figma-ds-cli var create-batch <json> -c collection` creates many at once.
- `figma-ds-cli var visualize` renders a token visualization.
- `figma-ds-cli use|theme <name> [--dry-run]` applies a collection or theme. All of these are MUTATING. The `--dry-run` form of use/theme is a read-only preview.

#### Destructive deletes

- `figma-ds-cli delete|remove [nodeId]` deletes a node by id or the current selection. It is node-scoped, not variable-scoped, despite living in the same destructive tier as variable deletion.
- `figma-ds-cli var delete-all [-c collection]` deletes every local variable, or every variable in one named collection with `-c`.
- Both are DESTRUCTIVE. They require an explicit target, confirmation and a one-line rollback.

### Limits

- There is no dedicated command to delete a single named variable or an arbitrary batch of variables. `var delete-all` is all-or-nothing (optionally collection-scoped).
- The destructive deletes are never reached through an active-selection fallback.

### Source

| File | Type | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Document | Variable, collection and token verb surface |
| `references/tool-surface.md` | Document | READ-ONLY / MUTATING / DESTRUCTIVE classification for tokens |
| `manual-testing-playbook/safety-gate/destructive-verb-refused.md` | Playbook | Proves an unconfirmed destructive verb such as `var delete-all` is refused |

### Related

- [Render and create](#render-and-create) covers the authoring verbs tokens are bound into
- [Export](#export) covers exporting token styles as CSS or Tailwind

---

## Export

Use this to write assets and code out of the document: PNG/SVG, CSS, Tailwind, JSX and Storybook. Export is read-only against the Figma document but writes local files. It always requires an explicit output path and must never silently overwrite an existing file.

**Example:** `figma-ds-cli export css`

### How it works

- `figma-ds-cli export screenshot [-o file] [-s scale] [-f png|jpg|svg|pdf]` exports the selected node or current page as a screenshot, PNG or SVG.
- `figma-ds-cli export node <nodeId> [-o file] [-s scale] [-f png|svg|pdf|jpg]` exports one specific node by id.
- `figma-ds-cli export css` and `figma-ds-cli export tailwind` export the file's variables as CSS custom properties or a Tailwind config. They take no node or output argument in this release.
- `figma-ds-cli export-jsx [nodeId] [-o file] [--pretty]` exports a node (or the selection) as JSX.
- `figma-ds-cli export-storybook [nodeId] [-o file]` exports Storybook stories. Both print to stdout unless `-o`/`--output` names a file.

### Limits

- None of these change the Figma document, but every form that writes a local file needs an explicit output path.
- An existing-path collision is surfaced, never silently clobbered. The agent refuses or asks before overwriting an existing file.

### Source

| File | Type | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Document | Export verb surface and output flags |
| `references/tool-surface.md` | Document | READ-ONLY (explicit output) classification and no-overwrite rule |
| `manual-testing-playbook/read-only/read-only-export.md` | Playbook | Proves export targets an explicit path and never silently overwrites |

### Related

- [Inspect](#inspect) covers the read-only inspect verbs that precede an export
- [A11y and analysis](#a11y-and-analysis) covers the other always-safe read-only area

---

## A11y and analysis

Use this to audit and analyze the document without changing it. Run an accessibility check or a general analysis to learn about the document before you decide on any change. Everything here is READ-ONLY.

**Example:** `figma-ds-cli a11y audit --level AA --json`

### How it works

- `figma-ds-cli a11y ...` runs accessibility checks on nodes or the document.
- `figma-ds-cli analyze ...` runs general analysis.
- `figma-ds-cli analyze-url <url>` analyzes a design at a URL.
- `figma-ds-cli verify ...` verifies the result of a prior operation.
- `figma-ds-cli gradient extract <node>` extracts a gradient without applying it, which keeps it READ-ONLY.

### Limits

- `gradient extract --apply-to` writes the gradient back and is therefore MUTATING. The applied form belongs to the render and create surface, not here.

### Source

| File | Type | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Document | A11y, analyze, verify and gradient verb surface |
| `references/tool-surface.md` | Document | READ-ONLY classification and the gradient apply boundary |
| `manual-testing-playbook/read-only/read-only-inspect.md` | Playbook | Proves the read-only verb contract that a11y and analysis share |

### Related

- [Inspect](#inspect) covers the read-only structure verbs a11y and analysis build on
- [Render and create](#render-and-create) covers the applied gradient path, which is mutating

---

## Optional MCP context

Use this when you need Figma as model input, or when a write fits an MCP better than a CLI verb. The skill works fully with the CLI alone, so the two routes here are opt-in.

**Example:** `figma.figma_figma_get_status`

### How it works

- The Code Mode `figma` manual runs Southleft's `figma-console-mcp` and works in every runtime.
- The manual runs `figma-console-mcp` over stdio, with its configuration in `.utcp_config.json`.
- Figma's official remote server works natively in Claude Code and Codex, whose OAuth clients Figma admits.
- The Code Mode manual replaced the Framelink `figma-developer-mcp` manual, which was read-only with two tools.
- `figma-ds-cli` itself does not ship or spawn an MCP (source-verified zero hits), and its daemon is a private HTTP/WebSocket bridge, not an MCP server.
- The `figma` manual needs a Figma personal access token in `.env` as `figma_FIGMA_ACCESS_TOKEN` (Code Mode prefixes the manual name) and lists 155 tools with `FIGMA_TOOLSETS=all`.
- Reads such as `figma_get_variables` and `figma_get_file_data` use the token.
- Writes such as `figma_execute` and `figma_create_variable` need the Desktop Bridge plugin running in the Figma file and follow the same MUTATING and DESTRUCTIVE gates as CLI verbs.
- Calls go through `call_tool_chain()` as `figma.figma_<tool>`, so the status check is `figma.figma_figma_get_status`.

### Limits

- Figma's official server cannot run through Code Mode, because Figma's allowlist rejects the `mcp-remote` client with 403.
- The agent always discovers first with `search_tools()` / `tool_info()` and never claims a tool works until discovery confirms it.

### Source

| File | Type | Role |
|---|---|---|
| `references/mcp-wiring.md` | Document | The three routes, the route choice per runtime, the console token, plugin and call syntax |
| `scripts/print-utcp-snippets.sh` | Code | Prints the Code Mode `.utcp_config.json` snippet for the `figma` manual |
| `manual-testing-playbook/optional-mcp/framelink-discovery.md` | Playbook | Discovers the `figma` manual and tool names live before any invocation |

### Related

- [Connect and daemon](#connect-and-daemon) covers the primary CLI transport these routes sit beside
- [Inspect](#inspect) covers the CLI read-only inspect verbs that cover most read needs
