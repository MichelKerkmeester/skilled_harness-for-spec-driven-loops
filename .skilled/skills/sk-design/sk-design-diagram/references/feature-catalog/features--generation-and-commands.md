---
title: "sk-design-diagram: Generation and commands"
description: "Feature catalog for diagram generation and command and hub integration."
version: 1.2.7.0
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

# sk-design-diagram: Generation and commands

[All features](feature-catalog.md) · [Type selection and routing](#type-selection-and-routing) · [Editorial style and connectors](#editorial-style-and-connectors) · [Onboarding flow](#onboarding-flow) · [Primitive variants](#primitive-variants) · [create-diagram command](#create-diagram-command) · [Hub registration](#hub-registration)

---

## Type selection and routing

Use this when a diagram request comes in, whether it comes from the `/design:diagram` command or from natural-language routing. The router decides what kind of work is asked for and, for a generate request, which of the 27 type grammars fits. The type choice is the single most load-bearing decision, because an architecture, flowchart, sequence and swimlane each carry different layout conventions, per-type ceilings and anti-patterns.

**Example:** `Draw an architecture diagram of our checkout service and its dependencies.`

### How it works

#### Request shape routing

- The router detects the request shape from source extensions and intent vocabulary.
- It classifies each request into one of five intents (GENERATE, IMPORT, EXPORT, ASCII_MARKDOWN or STYLE) and resolves the output format.
- Generate requests match type vocabulary plus "diagram" with no file source.
- Import requests match a `.drawio`, `.mmd` or `.mermaid` path or extension.
- Export requests match `export`, `png`, `svg`, `rasterize` or "save as".
- ASCII_MARKDOWN requests match plain-text or box-drawing flowchart wording and resolve the `ascii-markdown` format to `references/ascii-format/pattern-selection.md` and one `assets/ascii-patterns/*.md` asset.
- STYLE requests match the customize, onboard or brand vocabulary and load `references/foundations/onboarding.md` with the always-loaded style guide.
- DESIGN_MD_THEME requests name a DESIGN.md, a style reference, a diagram theme or a repaint and load `references/design-md-theming.md`.
- Each intent scores keyword hits and the top-scoring intent wins. The router scores request vocabulary (`diagram`, `architecture`, `sequence`, `drawio`, `mermaid`, `export`, `png`, plus the ascii-markdown and customize wording) with an ambiguity delta of 1.
- When the top two scores sit within that delta, both are returned so the caller can resolve the near-tie.

#### Type selection

- For generate requests the selection guide maps what is being shown to one of the 27 types: components plus connections in a system to Architecture, decision logic with branches to Flowchart, time-ordered messages between actors to Sequence, entities plus fields to ER/data model, cross-functional handoffs to Swimlane.

The rules of thumb are stable:
- If a 3-column table communicates the same thing, pick the table.
- If two types both fit, pick the dominant axis rather than hybridizing grammars.
- If the request is past the complexity budget, split into an overview plus detail.

#### Resource loading

- The router loads `references/foundations/style-guide.md` on every diagram.
- For generate requests it loads the matching `references/types/type-*.md` convention before drawing.
- For import and export requests it loads the import or export reference.
- Primitives and assets load only on demand.
- Every path is guarded and loaded only if it exists, so a missing reference simply does not load and the route falls back to the nearest guidance already loaded.

### Limits

- A request with no recognized signal falls back to a disambiguation checklist that asks for the request shape, target path, style-guide status and verification expectations.
- The main failure mode is picking a type by vocabulary rather than by what the reader is being shown.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` (Smart Routing + selection guide) | Document | Request-shape classification and the 27-type selection guide in `SKILL.md` |
| `ROUTER.md` (`## 3. MACHINE ROUTER`) | Document | The intent map, resource map and loading levels in `ROUTER.md` §3 |
| `references/types/type-*.md` (27 files) | Document | Per-type layout conventions, per-type ceilings, and anti-patterns loaded conditionally for generate requests |
| `.skilled/commands/design/assets/diagram-auto.yaml`, `diagram-confirm.yaml` | Config | Workflow YAML that carries the generate/import/export detection steps executed by the `/design:diagram` router |
| `manual-testing-playbook/diagram-generation/type-selection-and-routing.md` | Playbook | Scenario DIA-001 verifies request classification, selection-guide mapping, and that the matching type reference is loaded before drawing |
| `references/foundations/style-guide.md` | Document | The always-loaded design-system tokens that accompany the type reference |

### Related

- [Editorial style and connectors](#editorial-style-and-connectors): the design system and connector rules applied once a type is selected
- [Onboarding flow](#onboarding-flow): the style-guide gate that precedes the first diagram in a project

---

## Editorial style and connectors

Every diagram the packet produces draws against this shared editorial design system. It is the visual contract behind the packet's output. Colors and typography are referred to by semantic role and resolved in `references/foundations/style-guide.md`, the single source of truth for tokens, so changing that file re-skins every future diagram without touching type-specific logic.

### How it works

#### Design tokens and skins

- All colors, typography and tokens live in `references/foundations/style-guide.md` as semantic roles: `paper`, `ink`, `muted`, `accent`, `link` and derived roles. The hex values are looked up there rather than inlined.
- The default skin is a cool editorial palette: white-smoke paper, jet-black ink, atomic-tangerine accent, blue-slate muted.
- A light-to-dark inversion rule flips the RGB of ink-toned alpha colors.
- A small series palette is opt-in for the radar type only.
- A separate fixed terminal skin provides the terminal-window register and is not affected by onboarding.
- Typography is load-bearing. The page title uses Instrument Serif, human-readable names use Geist sans and technical sublabels use Geist Mono.

#### Layout, grid and budget

- The 4px grid is non-negotiable: every font size, coordinate, node dimension, gap and radius is divisible by 4. Stroke widths and opacity values are exempt.
- Each diagram stays within the complexity budget of 9 nodes, 12 arrows/transitions, 2 focal (accent) elements and 2 annotation callouts. Per-type ceilings live in the relevant `references/types/type-*.md`.
- The page layout is a header (eyebrow, title, optional subtitle), the diagram container, varied-width summary cards and a footer.
- The legend is a horizontal bottom strip separated by a hairline.

#### Mandatory connector rules

- Five non-negotiable connector rules apply to every diagram of every type.
- Off-axis connectors use rounded right-angle elbows (quarter-arc `r=8`, minimum `r=6`). A straight `<line>` is reserved for endpoints that share an x or y coordinate.
- Every arrow label has an opaque mask rect and a visible 6-10px gap above its connector.
- No two connectors overlap, share a stroke path or run on top of each other. Crossings use the bridge/hop primitive and offsets of at least 12px.
- Connectors entering or exiting the same box edge fan out with their own attach points at least 12px apart.
- A connector never routes behind a box that is not its source or destination. When the box is geometrically unavoidable, the stroke is dashed, the label sits at the visible end and no arrowhead lands on the intervening box.

#### Templates and variants

- Every diagram ships from a copied template in `assets/`: `starter-light.html` (minimal light, default), `starter-dark.html`, `starter-full.html` (full editorial) and `starter-terminal.html`.
- The sketchy variant applies a displacement filter to any minimal variant.
- The consultant-special quadrant example ships alongside the quadrant reference.
- Creating a diagram means running these steps in order:
1. Copy the closest variant.
2. Load the matching type reference.
3. Replace the eyebrow, title and SVG body with prefixed accessible IDs.
4. Run the taste gate before delivery.

### Limits

- The caller is the agent drawing the diagram. The taste gate catches the failure modes: off-grid coordinates, over-accented focal signals and connectors that a reader cannot trace.
- Diagonals are an automatic fail.
- JetBrains Mono is never used as a blanket dev font.
- The legend never floats inside the diagram area.

### Source

| File | Type | Role |
|---|---|---|
| `references/foundations/style-guide.md` | Document | Semantic token roles, typography font stack, stroke/radius/spacing tokens, node type-to-treatment mapping, and the terminal skin |
| `SKILL.md` (Design system, Core SVG primitives, Layout and spacing, RULES) | Document | The 4px grid, complexity budget, five mandatory connector rules, and the taste-gate checklist |
| `assets/diagrams/template*.html` (template, template-dark, template-full, template-terminal) | Code | The four output variants every diagram is copied from |
| `manual-testing-playbook/diagram-generation/editorial-style-and-connectors.md` | Playbook | Scenario DIA-002 verifies the 4px grid, accent limit, five connector rules, typography roles, and the bottom legend strip |
| `references/foundations/style-guide.md` | Document | The design-system rules the taste gate checks against |

### Related

- [Primitive variants](#primitive-variants): the on-demand primitives (callouts, sketchy, terminal, icons) layered on this design system
- [Type selection and routing](#type-selection-and-routing): the type conventions that pair with the always-loaded style guide

---

## Onboarding flow

Use this before the first diagram in a project. The gate verifies that the style guide has been customized, so default-skinned diagrams are never silently shipped into a branded project. When customization is wanted, onboarding reads a design source, extracts the palette and typography, maps them to the semantic roles and rewrites `style-guide.md` so every future diagram inherits the new skin.

### How it works

#### Style-guide gate

- Before the first diagram in a project, the agent about to draw it opens `references/foundations/style-guide.md` and checks the default tokens.
- If the `accent` value is still the shipped default, the gate pauses and asks the user how to proceed: (a) pull from a website URL, (b) extract from an installed skill, (c) extract from a local folder or design-system directory, (d) paste tokens manually, or (e) proceed with the default for now.
- Once customized, or when the user explicitly opts for the default, the gate is skipped on subsequent runs.
- A simple detection treats an `accent` value that differs from the shipped default as custom.

#### Extraction pipeline

All source methods follow the same flow:
1. Read the source.
2. Extract dominant colors and fonts.
3. Map them to semantic roles (`paper`, `ink`, `muted`, `accent`, `paper-2`, `rule`).
4. Run constraint checks.
5. Propose a `style-guide.md` diff.
6. Write only after approval.

- The constraint checks are explicit: ink must hit WCAG AA contrast on paper, the accent must be the most saturated color and paper must not be pure white.
- The diff preview shows only the tokens table.
- Low-confidence role guesses are flagged so the user can correct them before anything is written.

#### Source methods and edge cases

- URL onboarding asks the user for the site and lets the calling AI session's own tools fetch it. The packet declares no network-fetch tool.
- URL onboarding then prefers CSS custom properties, rendered `getComputedStyle` samples or a screenshot color histogram.
- Skill and folder onboarding glob for CSS custom properties, Style Dictionary / Figma token JSON, Markdown token tables and inline `<style>` blocks, then map variable names to roles by name heuristic.

### Limits

- The write step is never automatic.
- Multiple accent candidates are listed for the user to pick rather than guessed.
- Dark-mode-first sources ask whether to invert.
- A source with no token files falls back to reading prose for hex values and showing the inferred table explicitly.
- The main failure mode is a source that yields no usable tokens or ambiguous role mappings.

### Source

| File | Type | Role |
|---|---|---|
| `references/foundations/onboarding.md` | Document | The URL, skill, and folder extraction methods, role mapping heuristics, contrast checks, and diff-approval workflow |
| `references/foundations/style-guide.md` | Document | The semantic role tables and constraints that onboarding rewrites after approval |
| `SKILL.md` (Style-guide gate) | Document | The before-first-diagram gate, the five customization options, and the accent-based skip detection |
| `manual-testing-playbook/diagram-generation/onboarding-flow.md` | Playbook | Scenario DIA-003 verifies the gate fires on the shipped default accent, extraction maps roles with confidence, and `style-guide.md` is written only after approval |
| `references/foundations/onboarding.md` | Document | The extraction flow the scenario exercises |

### Related

- [Type selection and routing](#type-selection-and-routing): the routing that precedes the style-guide gate on a generate request
- [Primitive variants](#primitive-variants): the terminal skin that intentionally is not affected by onboarding

---

## Primitive variants

Use these when the user explicitly asks for an editorial aside, a hand-drawn register, CLI chrome or iconography. The core SVG building blocks (background, arrow markers, node boxes, arrow labels, legend) are always part of a diagram, and these four primitives are optional registers layered on top. Each lives in its own `references/primitives/primitive-*.md` file and loads on demand rather than on every diagram, because each trades away some of the default design-system grammar in exchange for its specific effect.

### How it works

#### Annotation callouts

- An annotation callout is an italic Instrument Serif aside with a dashed Bézier leader and a landing dot. It is marginalia that marks a detail without competing with the primary grammar.
- The italic-plus-serif combination is load-bearing.
- The dashed leader distinguishes it from primary arrows.
- Callouts sit in margins (top-right, bottom-left) and never inside the active diagram area.

#### Sketchy filter

- The sketchy variant is an SVG displacement filter (`feTurbulence` plus `feDisplacementMap`) that wobbles strokes into a hand-drawn editorial register without changing the layout.
- The critical rule is that shapes are filtered but text is not. Text sits in a sibling group outside the filtered group so legibility stays crisp.
- Tuning parameters cover `baseFrequency`, `numOctaves`, `scale` and `seed`.

#### Terminal skin

- The terminal window primitive wraps any diagram in a fake terminal window: a titlebar with three macOS-style dots, a `$` prompt line and monospace type throughout.
- It is a second, fixed skin with its own nine-token palette that is not part of the light/dark inversion rule and is not affected by onboarding.
- Every diagram in this register uses the same tokens regardless of host brand.
- The one-accent rule still holds: one dot is accent, the other two are soft.
- Typography runs about 1-2px above the default scale because monospace reads small.

#### Icon library

- The icon library is a monochrome 24×24 set used in IT/cloud diagrams, and each glyph uses `currentColor` so it inherits the active skin or any user-onboarded brand palette.
- Icons are organized into categories (compute, people, network, data, Kubernetes, action, DevOps, brand, data stack, language, statistical tools, file formats) with license attribution per icon.
- Generic icons are stroked at 1.5px and brand silhouettes are filled.
- The gallery in `assets/style-reference/harness-diagram/icons.html` is the browse surface, and its specimen glyphs are decorative (`aria-hidden="true"`).

### Limits

- Italic sans or mono is not allowed in a callout.
- At most 2 callouts may appear per diagram.
- The sketchy filter is meant for essay-style pages, not technical documentation, dense labels or dark variants.
- Pure black is banned in the terminal skin.

### Source

| File | Type | Role |
|---|---|---|
| `references/primitives/primitive-annotation.md` | Document | The callout grammar (italic serif text, dashed Bézier leader, landing dot), margin rule, and 2-per-diagram cap |
| `references/primitives/primitive-sketchy.md` | Document | The displacement-filter grammar, tuning parameters, and the filter-shapes-not-text rule |
| `references/primitives/primitive-terminal.md` | Document | The fixed terminal skin tokens, titlebar chrome, monospace typography, and one-accent rule |
| `references/primitives/primitive-icons.md` | Document | The monochrome icon library with per-icon SVG snippets, categories, and license attribution |
| `assets/style-reference/harness-diagram/icons.html`, `assets/diagrams/starter-terminal.html` | Code | The icon gallery and the terminal template variant the primitive is applied to |
| `manual-testing-playbook/diagram-generation/primitive-variants.md` | Playbook | Scenario DIA-004 verifies callout limits, the sketchy filter on shapes only, the terminal skin, and the icon library |
| `references/primitives/primitive-annotation.md` | Document | The callout grammar exercised in the scenario |

### Related

- [Editorial style and connectors](#editorial-style-and-connectors): the base design system these primitives layer on
- [Onboarding flow](#onboarding-flow): the brand onboarding that the terminal skin intentionally does not inherit

---

## create-diagram command

Use this to create a diagram from the command line. The command is a thin router, not the workflow itself. It separates execution routing from user-facing presentation: the router loads the presentation contract, resolves the execution mode and binds a workflow YAML, while every prompt, setup/status dashboard and result display comes from the presentation contract.

**Example:** `/design:diagram docs/order-flow.html "sequence diagram of our order placement flow" :auto`

### How it works

#### Router contract

- The router owns three assets: the presentation contract (`diagram-presentation.txt`), the auto workflow (`diagram-auto.yaml`) and the confirm workflow (`diagram-confirm.yaml`).
- The caller invokes `/design:diagram <target>.html [description] [--import source] [--type type] [:auto|:confirm]`.
- The router then runs this sequence:
1. Read the presentation contract.
2. Run its Phase 0 verification and setup resolution.
3. Resolve the execution mode from `$ARGUMENTS` or the setup answer (`:auto` or `:confirm`).
4. Load the workflow YAML bound to that mode.
5. Execute it step by step.

#### Modes and workflow

- `:auto` executes autonomously with pre-bound setup answers for non-interactive setup.
- `:confirm` (or an omitted mode) runs the same steps as an interactive, checkpointed workflow, so it is the default.
- The bound workflow runs the diagram pipeline:
1. Detect the generate/import/export request shape.
2. Load the style guide plus the matching `references/types/type-*.md` or import/export reference.
3. Draw or redraw against the shared design system and complexity budget.
4. Validate the accessible-SVG contract before delivery.
- The `--import` and `--type` arguments route directly into shape detection and type selection.

#### Presentation boundary

- User-facing wording lives only in `diagram-presentation.txt`: startup questions, Phase 0 verification, the setup dashboard, confirmation prompts, status display, completion display and next-step text.
- The router never invents visible wording for those surfaces. It only selects the workflow YAML and execution mode.
- The command's metadata registers the same choreography in `command-metadata.json`: load the `sk-design` hub routing table, load the `sk-design-diagram` mode contract, then load the presentation contract before resolving setup and execution mode.

### Limits

- If any referenced asset is missing, the router stops and reports the missing path.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/design/diagram.md` | Document | The `/design:diagram` router contract: owned assets, mode routing, execution targets, and the presentation boundary |
| `.skilled/commands/design/assets/diagram-auto.yaml` | Config | The bound workflow executed in `:auto` mode |
| `.skilled/commands/design/assets/diagram-confirm.yaml` | Config | The bound workflow executed in `:confirm` mode (also the default when mode is omitted) |
| `.skilled/commands/design/assets/diagram-presentation.txt` | Code | The presentation contract that owns all user-facing wording |
| `manual-testing-playbook/command-and-hub-integration/design-diagram-command.md` | Playbook | Scenario CMD-001 verifies the router loads the presentation contract, binds the correct workflow YAML, and produces the diagram without inventing prompts |
| `.skilled/skills/sk-design/command-metadata.json` | Config | The `/design:diagram` command metadata and choreography |

### Related

- [Hub registration](#hub-registration): the registration that binds the `/design:diagram` command to this packet

---

## Hub registration

Use this when you need to know how `sk-design-diagram` is wired into the `sk-design` hub. The packet is a nested workflow packet under the `sk-design` parent hub and carries no independent advisor identity.

Discovery, routing and command dispatch resolve through the three hub-owned registry files, keeping `sk-design` as the single advisor root for its modes, matching the pattern the hub's other modes use. The registration spans `workflowMode`, command and aliases in `mode-registry.json`, router signals in `hub-router.json`, leaves in `leaf-manifest.json` and command choreography in `command-metadata.json`.

### How it works

#### mode-registry.json entry

- The packet registers as `workflowMode: "sk-design-diagram"`, `packetKind: "workflow"`, `backendKind: "template-scaffold"`, bound to `packet`/`packetSkillName: "sk-design-diagram"` and `command: "/design:diagram"`.
- Its tool surface allows `Read`/`Write`/`Edit`/`Bash`/`Grep`/`Glob`, forbids `Task` and declares `mutatesWorkspace: true`.
- The entry carries 27 aliases spanning three groups.
- Generation: `create diagram`, `diagram`, `architecture diagram`, `sequence diagram`, `ER diagram`, `state machine diagram`, `data model diagram`, `swimlane`, `venn diagram`, `org chart`, `quadrant diagram`, `gantt chart`.
- Import/export: `draw.io`, `drawio`, `mermaid diagram`, `redraw diagram`, `export diagram`.
- The merged `sk-create-flowchart` ASCII/markdown vocabulary: `create flowchart`, `flowchart`, `ASCII flowchart`, `workflow diagram`, `text diagram`, `text characters`, `decision tree`, `decision branch`, `parallel execution diagram`, `approval loop diagram`.

#### hub-router.json signals

- The router's `tieBreak` list includes `sk-design-diagram` alongside the hub's other modes.
- Its own entry under `routerSignals` (`"sk-design-diagram": { "weight": 3, "classes": ["create-diagram-aliases"], "resources": ["sk-design-diagram/SKILL.md"] }`) binds the packet to a dedicated `create-diagram-aliases` keyword class.
- The class carries the full alias set plus additional signal phrases (`entity relationship diagram`, `radar chart`, `high-level diagram`, `medallion diagram`, `data flow diagram`, `self-contained HTML diagram`, `editorial diagram`) beyond the mode-registry alias list.
- Natural-language requests route correctly even when they do not match an alias verbatim.

### Limits

- The packet root carries no `graph-metadata.json`, `description.json`, `mode-registry.json` or `hub-router.json` of its own.
- Advisor identity and cross-packet routing live exclusively at the `sk-design` hub root, per the standard/nested-workflow-packet contract.
- `validate_skill_package.py` is the packaging gate that enforces this shape at intake.
- `ci-skill-root-metadata.cjs` is the fleet-wide audit that confirms the hub itself stays class H clean after the registration.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/mode-registry.json` | Config | The `sk-design-diagram` `workflowMode` entry: command, aliases, tool surface |
| `.skilled/skills/sk-design/hub-router.json` | Config | The `create-diagram-aliases` weighted keyword class and `tieBreak` membership |
| `.skilled/skills/sk-design/command-metadata.json` | Config | The `/design:diagram` command choreography entry |
| `manual-testing-playbook/command-and-hub-integration/hub-registration.md` | Playbook | Scenario CMD-002 verifies the packet resolves through hub routing without a packet-local advisor identity |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate_skill_package.py` | Test | Packaging gate that enforces the no-packet-local-metadata invariant |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/ci-skill-root-metadata.cjs` | Test | Fleet-wide audit confirming the `sk-design` hub stays class H clean |

### Related

- [create-diagram command](#create-diagram-command): the `/design:diagram` router this registration binds to
