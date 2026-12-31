---
title: "mcp-figma: RENDER AND CREATE"
description: "Feature catalog for the RENDER AND CREATE category of the mcp-figma skill."
version: 1.0.2.0
importance_tier: "important"
contextType: "general"
trigger_phrases:
  - "figma render jsx"
  - "figma create frame"
  - "figma authoring"
  - "figma variants"
  - "figma eval raw run"
---

# mcp-figma: RENDER AND CREATE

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

See [Render and create](#render-and-create) for the authoring surface, the dry-run previews, and the arbitrary-execution caveat.

## Render and create

**Render and create (figma-ds-cli render / create / set)**

Author content in the Figma document behind gates: render JSX nodes, create frames/icons/images and primitives, lay out, duplicate, componentize, and generate variants; eval/raw/run are arbitrary execution.

Authors content in the document: renders JSX-described nodes, creates frames, icons, images, and primitives, lays out, duplicates, converts to components, and generates variants and combos. This is the write direction, and every verb here is gated.

Every verb in this area changes the Figma document and is MUTATING (with an ARBITRARY subset for `eval`/`raw`/`run`), except `arrange`, which the installed binary's own `--help` labels DESTRUCTIVE because it repositions ALL top-level frames with no per-frame target. A typical caller proposes an authoring action, the agent describes the effect and a rollback and confirms an explicit target, then the verb runs. `--dry-run` variants of unstack, use, and combos are read-only previews; `arrange` has no `--dry-run` and needs the destructive confirm + rollback ceremony instead.

### How It Works

#### Render and create primitives

`figma-ds-cli render <jsx>` renders a JSX-described node into the document and `figma-ds-cli render-batch <source>` renders multiple nodes in one pass. The create primitives are `figma-ds-cli create frame|icon|image|rect|ellipse|text|line|component|group|autolayout ...`, all subcommands of `create`, as the installed `figma-ds-cli 1.2.0 create --help` lists them. Prefer `render`/`render-batch` over `eval` for visual nodes, because `eval` bypasses positioning.

#### Layout, transform, and generation

`figma-ds-cli set <prop> <value>` sets a property (fill and others; supports `var:name`). Layout verbs `figma-ds-cli sizing|padding|gap|align <node> ...` adjust sizing, padding, gap, and alignment. `figma-ds-cli unstack [-g] [--dry-run]` spreads overlapping nodes with a read-only preview and is MUTATING, while `figma-ds-cli arrange [-g] [-c]` rearranges ALL top-level frames on canvas with no `--dry-run` and is **DESTRUCTIVE** (confirm + explicit scope + rollback, prefer `unstack` for a bounded overlap fix). `figma-ds-cli duplicate <node>` duplicates a node, and `figma-ds-cli node to-component <node>` converts a node into a component. `figma-ds-cli variants|sizes|combos ... [--dry-run]` generates component variants, sizes, or combos; `figma-ds-cli shadcn add <component>` adds shadcn primitives; and `figma-ds-cli screenshot-url | recreate-url <url>` captures or recreates a design from a URL. All of these except `arrange` are MUTATING.

#### Arbitrary execution

`figma-ds-cli eval|raw|run ...` runs arbitrary code or commands and can do anything, so it is tagged ARBITRARY: treat it as mutating and review the code or command before running it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/figma-cli-reference.md` | Shared | Render, create, layout, and generation verb surface |
| `references/tool-surface.md` | Shared | MUTATING, DESTRUCTIVE, and ARBITRARY gating taxonomy |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/safety-gate/destructive-verb-refused.md` | Manual playbook | The gate that authoring and destructive verbs share, proven via negative control |

### Related

- [Design-system extract and import](feature-catalog.md#design-system-extract-and-import-1) covers import, the other gated write verb
- [Tokens and variables](feature-catalog.md#tokens-and-variables-1) covers token authoring and the destructive bulk deletes
