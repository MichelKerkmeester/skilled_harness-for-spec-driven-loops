---
title: "sk-design-diagram: GENERATION AND COMMANDS"
description: "Feature catalog for DIAGRAM GENERATION and COMMAND AND HUB INTEGRATION."
version: 1.2.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Type selection and routing"
  - "diagram type selection guide"
  - "27 diagram types"
  - "create diagram"
  - "/design:diagram"
  - "Editorial style and connectors"
  - "diagram design system"
  - "mandatory connector rules"
  - "4px grid complexity budget"
  - "diagram style guide"
  - "Onboarding flow"
  - "style guide gate"
  - "onboard style guide"
  - "extract palette from url"
  - "customize diagram skin"
  - "Primitive variants"
  - "annotation callout"
  - "sketchy filter"
  - "terminal window skin"
  - "diagram icon library"
  - "create-diagram command"
  - "diagram command router"
  - "create diagram auto confirm mode"
  - "presentation contract"
  - "hub registration"
  - "mode-registry.json entry"
  - "hub-router.json signals"
  - "sk-design advisor identity"
  - "packet registration"
---

# sk-design-diagram: GENERATION AND COMMANDS

## Type selection and routing

**Type selection and routing (/design:diagram)**

Classifies each request into one of five intents (GENERATE, IMPORT, EXPORT, ASCII_MARKDOWN or STYLE), resolves the output format, then selects one of the 27 supported diagram types and loads the matching references/types/type-*.md convention before drawing.

Classifies each request into one of five intents (GENERATE, IMPORT, EXPORT, ASCII_MARKDOWN or STYLE), resolves the output format, then selects one of the 27 supported diagram types and loads the matching `references/types/type-*.md` convention before drawing.

Every diagram request starts in the router: it decides what kind of work is being asked for and, for a generate request, which of the 27 type grammars fits. The type choice is the single most load-bearing decision — an architecture, flowchart, sequence, and swimlane each carry different layout conventions, per-type ceilings, and anti-patterns. The typical caller is the `/design:diagram` command or natural-language routing, and the main failure mode is picking a type by vocabulary rather than by what the reader is being shown.

### How It Works

#### Request shape routing

The router detects the request shape from source extensions and intent vocabulary. Generate requests match type vocabulary plus "diagram" with no file source; import requests match a `.drawio`, `.mmd`, or `.mermaid` path or extension; export requests match `export`, `png`, `svg`, `rasterize`, or "save as". ASCII_MARKDOWN requests match plain-text or box-drawing flowchart wording and resolve the `ascii-markdown` format to `references/ascii-format/pattern-selection.md` and one `assets/ascii-patterns/*.md` asset; STYLE requests match the customize, onboard or brand vocabulary and load `references/foundations/onboarding.md` with the always-loaded style guide; DESIGN_MD_THEME requests name a DESIGN.md, a style reference, a diagram theme or a repaint and load `references/design-md-theming.md`. Each intent scores keyword hits, the top-scoring intent wins, and when the top two scores sit within an ambiguity delta of 1 both are returned so the caller can resolve the near-tie. A request with no recognized signal falls back to a disambiguation checklist asking for the request shape, target path, style-guide status, and verification expectations.

#### Type selection

For generate requests the selection guide maps what is being shown to a diagram type — components plus connections in a system maps to Architecture, decision logic with branches to Flowchart, time-ordered messages between actors to Sequence, entities plus fields to ER/data model, cross-functional handoffs to Swimlane, and so on across all 27 types. The rules of thumb are stable: if a 3-column table communicates the same thing, pick the table; if two types both fit, pick the dominant axis rather than hybridizing grammars; if the request is past the complexity budget, split into an overview plus detail.

#### Resource loading

The router loads `references/foundations/style-guide.md` on every diagram and loads the matching `references/types/type-*.md` conditionally for generate requests, the import or export reference for those shapes, and primitives and assets only on demand. Every path is guarded and loaded only if it exists, so a missing reference simply does not load and the route falls back to the nearest guidance already loaded.

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` (Smart Routing + selection guide); `ROUTER.md` (`## 3. MACHINE ROUTER`) | Handler | Request-shape classification and the 27-type selection guide in `SKILL.md`; the intent map, resource map and loading levels in `ROUTER.md` §3 |
| `references/types/type-*.md` (27 files) | Shared | Per-type layout conventions, per-type ceilings, and anti-patterns loaded conditionally for generate requests |
| `.skilled/commands/design/assets/diagram-auto.yaml`, `diagram-confirm.yaml` | Shared | Workflow YAML that carries the generate/import/export detection steps executed by the `/design:diagram` router |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/diagram-generation/type-selection-and-routing.md` | Manual playbook | Scenario DIA-001 verifies request classification, selection-guide mapping, and that the matching type reference is loaded before drawing |
| `references/foundations/style-guide.md` | Reference | Anchor for the always-loaded design-system tokens that accompany the type reference |

### Related

- [Editorial style and connectors](#editorial-style-and-connectors) — the design system and connector rules applied once a type is selected
- [Onboarding flow](#onboarding-flow) — the style-guide gate that precedes the first diagram in a project

## Editorial style and connectors

The shared editorial design system every diagram draws against: semantic color and typography tokens, the 4px grid, the complexity budget, and the five non-negotiable connector rules.

This is the visual contract behind every diagram the packet produces. Colors and typography are referred to by semantic role and resolved in `references/foundations/style-guide.md`, the single source of truth for tokens, so changing that file re-skins every future diagram without touching type-specific logic. The caller is the agent drawing the diagram, and the failure modes are the ones the taste gate catches: off-grid coordinates, over-accented focal signals, and connectors that a reader cannot trace.

### How It Works

#### Design tokens and skins

All colors, typography, and tokens live in `references/foundations/style-guide.md` as semantic roles — `paper`, `ink`, `muted`, `accent`, `link`, and derived roles — and the hex values are looked up there rather than inlined. The default skin is a cool editorial palette (white-smoke paper, jet-black ink, atomic-tangerine accent, blue-slate muted). A light-to-dark inversion rule flips the RGB of ink-toned alpha colors, a small series palette is opt-in for the radar type only, and a separate fixed terminal skin provides the terminal-window register without being affected by onboarding. Typography is load-bearing: the page title uses Instrument Serif, human-readable names use Geist sans, technical sublabels use Geist Mono, and JetBrains Mono is never used as a blanket dev font.

#### Layout, grid, and budget

The 4px grid is non-negotiable: every font size, coordinate, node dimension, gap, and radius is divisible by 4 (stroke widths and opacity values are exempt). Each diagram stays within the complexity budget of 9 nodes, 12 arrows/transitions, 2 focal (accent) elements, and 2 annotation callouts; per-type ceilings live in the relevant `references/types/type-*.md`. The page layout is a header (eyebrow, title, optional subtitle), the diagram container, varied-width summary cards, and a footer, with the legend as a horizontal bottom strip separated by a hairline — never floating inside the diagram area.

#### Mandatory connector rules

Five connector rules apply to every diagram of every type. Off-axis connectors use rounded right-angle elbows (quarter-arc `r=8`, minimum `r=6`); a straight `<line>` is reserved for endpoints that share an x or y coordinate, and diagonals are an automatic fail. Every arrow label has an opaque mask rect and a visible 6-10px gap above its connector. No two connectors overlap, share a stroke path, or run on top of each other — crossings use the bridge/hop primitive and offsets of at least 12px. Connectors entering or exiting the same box edge fan out with their own attach points at least 12px apart. A connector never routes behind a box that is not its source or destination, except when the box is geometrically unavoidable, and then the stroke is dashed, the label sits at the visible end, and no arrowhead lands on the intervening box.

#### Templates and variants

Every diagram ships from a copied template in `assets/` — `starter-light.html` (minimal light, default), `starter-dark.html`, `starter-full.html` (full editorial), and `starter-terminal.html`. The sketchy variant applies a displacement filter to any minimal variant, and the consultant-special quadrant example ships alongside the quadrant reference. Creating a diagram means copying the closest variant, loading the matching type reference, replacing the eyebrow/title/SVG body with prefixed accessible IDs, and running the taste gate before delivery.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/foundations/style-guide.md` | Shared | Semantic token roles, typography font stack, stroke/radius/spacing tokens, node type-to-treatment mapping, and the terminal skin |
| `SKILL.md` (Design system, Core SVG primitives, Layout and spacing, RULES) | Handler | The 4px grid, complexity budget, five mandatory connector rules, and the taste-gate checklist |
| `assets/diagrams/template*.html` (template, template-dark, template-full, template-terminal) | Shared | The four output variants every diagram is copied from |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/diagram-generation/editorial-style-and-connectors.md` | Manual playbook | Scenario DIA-002 verifies the 4px grid, accent limit, five connector rules, typography roles, and the bottom legend strip |
| `references/foundations/style-guide.md` | Reference | Anchor for the design-system rules the taste gate checks against |

### Related

- [Primitive variants](#primitive-variants) — the on-demand primitives (callouts, sketchy, terminal, icons) layered on this design system
- [Type selection and routing](#type-selection-and-routing) — the type conventions that pair with the always-loaded style guide

## Onboarding flow

The style-guide gate before the first diagram in a project, plus agent-mediated skin extraction from a website URL, an installed skill, or a local folder that rewrites style-guide.md.

The style-guide gate before the first diagram in a project, plus agent-mediated skin extraction from a website URL, an installed skill, or a local folder that rewrites `style-guide.md`.

Before generating the first diagram in a project, the packet verifies the style guide has been customized so default-skinned diagrams are never silently shipped into a branded project. When customization is wanted, onboarding reads a design source, extracts the palette and typography, maps them to the semantic roles, and rewrites `style-guide.md` so every future diagram inherits the new skin. The typical caller is the agent about to draw the first diagram, and the main failure mode is a source that yields no usable tokens or ambiguous role mappings.

### How It Works

#### Style-guide gate

Before the first diagram in a project, the agent opens `references/foundations/style-guide.md` and checks the default tokens. If the `accent` value is still the shipped default, the gate pauses and asks the user how to proceed: (a) pull from a website URL, (b) extract from an installed skill, (c) extract from a local folder or design-system directory, (d) paste tokens manually, or (e) proceed with the default for now. Once customized — or when the user explicitly opts for the default — the gate is skipped on subsequent runs; a simple detection treats an `accent` value that differs from the shipped default as custom.

#### Extraction pipeline

All source methods follow the same flow: read the source, extract dominant colors and fonts, map them to semantic roles (`paper`, `ink`, `muted`, `accent`, `paper-2`, `rule`), run constraint checks, propose a `style-guide.md` diff, and write only after approval. The constraint checks are explicit: ink must hit WCAG AA contrast on paper, the accent must be the most saturated color, and paper must not be pure white. The diff preview shows only the tokens table, and low-confidence role guesses are flagged so the user can correct before anything is written. The write step is never automatic.

#### Source methods and edge cases

URL onboarding asks the user for the site and lets the calling AI session's own tools fetch it (the packet declares no network-fetch tool), then prefers CSS custom properties, rendered `getComputedStyle` samples, or a screenshot color histogram. Skill and folder onboarding glob for CSS custom properties, Style Dictionary / Figma token JSON, Markdown token tables, and inline `<style>` blocks, then map variable names to roles by name heuristic. Ambiguity is surfaced rather than guessed: multiple accent candidates are listed for the user to pick, dark-mode-first sources ask whether to invert, and a source with no token files falls back to reading prose for hex values and showing the inferred table explicitly.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/foundations/onboarding.md` | Shared | The URL, skill, and folder extraction methods, role mapping heuristics, contrast checks, and diff-approval workflow |
| `references/foundations/style-guide.md` | Shared | The semantic role tables and constraints that onboarding rewrites after approval |
| `SKILL.md` (Style-guide gate) | Handler | The before-first-diagram gate, the five customization options, and the accent-based skip detection |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/diagram-generation/onboarding-flow.md` | Manual playbook | Scenario DIA-003 verifies the gate fires on the shipped default accent, extraction maps roles with confidence, and `style-guide.md` is written only after approval |
| `references/foundations/onboarding.md` | Reference | Anchor for the extraction flow the scenario exercises |

### Related

- [Type selection and routing](#type-selection-and-routing) — the routing that precedes the style-guide gate on a generate request
- [Primitive variants](#primitive-variants) — the terminal skin that intentionally is not affected by onboarding

## Primitive variants

Four on-demand primitives loaded only on explicit request: annotation callouts, the sketchy filter, the terminal skin, and the monochrome icon library.

The core SVG building blocks (background, arrow markers, node boxes, arrow labels, legend) are always part of a diagram. These primitives are distinct, optional registers layered on top when the user explicitly asks for an editorial aside, a hand-drawn register, CLI chrome, or iconography. Each lives in its own `references/primitives/primitive-*.md` file and is loaded on demand rather than on every diagram, because each trades away some of the default design-system grammar in exchange for its specific effect.

### How It Works

#### Annotation callouts

An annotation callout is an italic Instrument Serif aside with a dashed Bézier leader and a landing dot — marginalia that marks a detail without competing with the primary grammar. The italic-plus-serif combination is load-bearing (italic sans or mono is not allowed), the dashed leader distinguishes it from primary arrows, callouts sit in margins (top-right, bottom-left) and never inside the active diagram area, and at most 2 callouts may appear per diagram.

#### Sketchy filter

The sketchy variant is an SVG displacement filter (`feTurbulence` plus `feDisplacementMap`) that wobbles strokes into a hand-drawn editorial register without changing the layout. The critical rule is that shapes are filtered but text is not — text sits in a sibling group outside the filtered group so legibility stays crisp. Tuning parameters cover `baseFrequency`, `numOctaves`, `scale`, and `seed`, and the filter is meant for essay-style pages, not technical documentation, dense labels, or dark variants.

#### Terminal skin

The terminal window primitive wraps any diagram in a fake terminal window — a titlebar with three macOS-style dots, a `$` prompt line, and monospace type throughout. It is a second, fixed skin with its own nine-token palette that is not part of the light/dark inversion rule and is not affected by onboarding; every diagram in this register uses the same tokens regardless of host brand. The one-accent rule still holds (one dot is accent, the other two are soft), pure black is banned, and typography runs about 1-2px above the default scale because monospace reads small.

#### Icon library

The icon library is a monochrome 24×24 set used in IT/cloud diagrams, with each glyph using `currentColor` so it inherits the active skin or any user-onboarded brand palette. Icons are organized into categories (compute, people, network, data, Kubernetes, action, DevOps, brand, data stack, language, statistical tools, file formats) with license attribution per icon; generic icons are stroked at 1.5px and brand silhouettes are filled. The gallery in `assets/style-reference/harness-diagram/icons.html` is the browse surface, and its specimen glyphs are decorative (`aria-hidden="true"`).

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/primitives/primitive-annotation.md` | Shared | The callout grammar (italic serif text, dashed Bézier leader, landing dot), margin rule, and 2-per-diagram cap |
| `references/primitives/primitive-sketchy.md` | Shared | The displacement-filter grammar, tuning parameters, and the filter-shapes-not-text rule |
| `references/primitives/primitive-terminal.md` | Shared | The fixed terminal skin tokens, titlebar chrome, monospace typography, and one-accent rule |
| `references/primitives/primitive-icons.md` | Shared | The monochrome icon library with per-icon SVG snippets, categories, and license attribution |
| `assets/style-reference/harness-diagram/icons.html`, `assets/diagrams/starter-terminal.html` | Shared | The icon gallery and the terminal template variant the primitive is applied to |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/diagram-generation/primitive-variants.md` | Manual playbook | Scenario DIA-004 verifies callout limits, the sketchy filter on shapes only, the terminal skin, and the icon library |
| `references/primitives/primitive-annotation.md` | Reference | Anchor for the callout grammar exercised in the scenario |

### Related

- [Editorial style and connectors](#editorial-style-and-connectors) — the base design system these primitives layer on
- [Onboarding flow](#onboarding-flow) — the brand onboarding that the terminal skin intentionally does not inherit

## create-diagram command

**create-diagram command (/design:diagram)**

The /design:diagram router - a thin router that loads a presentation contract, resolves :auto or :confirm mode, and executes the bound workflow YAML.

The `/design:diagram` router — a thin router that loads a presentation contract, resolves `:auto` or `:confirm` mode, and executes the bound workflow YAML.

The command is a thin router, not the workflow itself. It separates execution routing from user-facing presentation: the router loads the presentation contract, resolves the execution mode, and binds a workflow YAML, while every prompt, setup/status dashboard, and result display comes from the presentation contract. The caller is a user invoking `/design:diagram <target>.html [description] [--import source] [--type type] [:auto|:confirm]`, and the main failure mode is a missing owned asset, which stops the router with the missing path reported.

### How It Works

#### Router contract

The router owns three assets: the presentation contract (`diagram-presentation.txt`), the auto workflow (`diagram-auto.yaml`), and the confirm workflow (`diagram-confirm.yaml`). If any referenced asset is missing, the router stops and reports the missing path. It reads the presentation contract, runs its Phase 0 verification and setup resolution, resolves the execution mode from `$ARGUMENTS` or the setup answer (`:auto` or `:confirm`), loads the workflow YAML bound to that mode, and executes it step by step.

#### Modes and workflow

`:auto` executes autonomously with pre-bound setup answers for non-interactive setup; `:confirm` (or an omitted mode) runs the same steps as an interactive, checkpointed workflow, so it is the default. The bound workflow runs the diagram pipeline: detect the generate/import/export request shape, load the style guide plus the matching `references/types/type-*.md` or import/export reference, draw or redraw against the shared design system and complexity budget, and validate the accessible-SVG contract before delivery. The `--import` and `--type` arguments route directly into shape detection and type selection.

#### Presentation boundary

User-facing wording — startup questions, Phase 0 verification, the setup dashboard, confirmation prompts, status display, completion display, and next-step text — lives only in `diagram-presentation.txt`. The router never invents visible wording for those surfaces; it only selects the workflow YAML and execution mode. The command's metadata registers the same choreography in `command-metadata.json`: load the `sk-design` hub routing table, load the `sk-design-diagram` mode contract, then load the presentation contract before resolving setup and execution mode.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/design/diagram.md` | Handler | The `/design:diagram` router contract: owned assets, mode routing, execution targets, and the presentation boundary |
| `.skilled/commands/design/assets/diagram-auto.yaml` | Shared | The bound workflow executed in `:auto` mode |
| `.skilled/commands/design/assets/diagram-confirm.yaml` | Shared | The bound workflow executed in `:confirm` mode (also the default when mode is omitted) |
| `.skilled/commands/design/assets/diagram-presentation.txt` | Shared | The presentation contract that owns all user-facing wording |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/command-and-hub-integration/design-diagram-command.md` | Manual playbook | Scenario CMD-001 verifies the router loads the presentation contract, binds the correct workflow YAML, and produces the diagram without inventing prompts |
| `.skilled/skills/sk-design/command-metadata.json` | Reference | Anchor for the `/design:diagram` command metadata and choreography |

### Related

- [Hub registration](#hub-registration) — the hub registration that binds the `/design:diagram` command to this packet

## Hub registration

The packet's registration in the sk-design hub: workflowMode, command, and aliases in mode-registry.json, router signals in hub-router.json, leaves in leaf-manifest.json, command metadata, and the no-packet-local-graph-metadata.json invariant.

The packet's registration in the `sk-design` hub: `workflowMode`, command, and aliases in `mode-registry.json`, router signals in `hub-router.json`, and command choreography in `command-metadata.json`, with no packet-local advisor metadata.

`sk-design-diagram` is a nested workflow packet under the `sk-design` parent hub. It carries no independent advisor identity: discovery, routing, and command dispatch all resolve through the three hub-owned registry files, keeping `sk-design` as the single advisor root for its modes, matching the pattern the hub's other modes use.

### How It Works

#### mode-registry.json entry

The packet registers as `workflowMode: "sk-design-diagram"`, `packetKind: "workflow"`, `backendKind: "template-scaffold"`, bound to `packet`/`packetSkillName: "sk-design-diagram"` and `command: "/design:diagram"`. Its tool surface allows `Read`/`Write`/`Edit`/`Bash`/`Grep`/`Glob`, forbids `Task`, and declares `mutatesWorkspace: true`. The entry carries 27 aliases spanning generation (`create diagram`, `diagram`, `architecture diagram`, `sequence diagram`, `ER diagram`, `state machine diagram`, `data model diagram`, `swimlane`, `venn diagram`, `org chart`, `quadrant diagram`, `gantt chart`), import/export (`draw.io`, `drawio`, `mermaid diagram`, `redraw diagram`, `export diagram`), and the merged `sk-create-flowchart` ASCII/markdown vocabulary (`create flowchart`, `flowchart`, `ASCII flowchart`, `workflow diagram`, `text diagram`, `text characters`, `decision tree`, `decision branch`, `parallel execution diagram`, `approval loop diagram`).

#### hub-router.json signals

The router's `tieBreak` list includes `sk-design-diagram` alongside the hub's other modes. Its own entry under `routerSignals` (`"sk-design-diagram": { "weight": 3, "classes": ["create-diagram-aliases"], "resources": ["sk-design-diagram/SKILL.md"] }`) binds the packet to a dedicated `create-diagram-aliases` keyword class carrying the full alias set plus additional signal phrases (`entity relationship diagram`, `radar chart`, `high-level diagram`, `medallion diagram`, `data flow diagram`, `self-contained HTML diagram`, `editorial diagram`) beyond the mode-registry alias list, so natural-language requests route correctly even when they don't match an alias verbatim.

#### No packet-local advisor identity

The packet root carries no `graph-metadata.json`, `description.json`, `mode-registry.json`, or `hub-router.json` of its own — advisor identity and cross-packet routing live exclusively at the `sk-design` hub root, per the standard/nested-workflow-packet contract. `validate_skill_package.py` is the packaging gate that enforces this shape at intake, and `ci-skill-root-metadata.cjs` is the fleet-wide audit that confirms the hub itself stays class H clean after the registration.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/mode-registry.json` | Registry | The `sk-design-diagram` `workflowMode` entry: command, aliases, tool surface |
| `.skilled/skills/sk-design/hub-router.json` | Registry | The `create-diagram-aliases` weighted keyword class and `tieBreak` membership |
| `.skilled/skills/sk-design/command-metadata.json` | Registry | The `/design:diagram` command choreography entry |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/command-and-hub-integration/hub-registration.md` | Manual playbook | Scenario CMD-002 verifies the packet resolves through hub routing without a packet-local advisor identity |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate_skill_package.py` | Test harness | Packaging gate that enforces the no-packet-local-metadata invariant |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs` | Test harness | Fleet-wide audit confirming the `sk-design` hub stays class H clean |

### Related

- [create-diagram command](#create-diagram-command) — the `/design:diagram` router this registration binds to
