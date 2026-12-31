---
title: "md-generator: Feature Catalog"
description: "Unified capability inventory for the md-generator skill, covering extraction, clustering, v3 Style Reference DESIGN.md writing, validation, reporting, and per-feature detection across a three-phase pipeline."
last_updated: "2026-06-26"
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "design system extraction"
  - "DESIGN.md generation"
  - "tokens.json output"
  - "extract design tokens from url"
  - "anti-hallucination design reference"
  - "design md feature catalog"
  - "extract design tokens"
  - "crawl website for css"
  - "npx ts-node scripts/extract.ts"
  - "run extraction phase"
  - "tokens.json from url"
  - "OKLCH color clustering"
  - "token stability classification"
  - "L1 L2 L3 L4 tokens"
  - "color role naming"
  - "cluster tokens by stability"
  - "generate visual report"
  - "design md html preview"
  - "report-gen.ts tokens.json"
  - "visual design preview"
  - "fidelity proof artifact"
  - "md-generator procedure card inventory"
  - "design system extraction card"
  - "design-md-generator private card"
  - "measured extraction card"
---

# md-generator: Feature Catalog

This document is the canonical capability inventory for the `md-generator` skill. The root catalog acts as the system-level directory: it summarizes each capability area, names the canonical scripts for each phase, and keeps the extraction-to-publication contract visible at a glance. The skill captures a live website's real, measured CSS into a v3 **Style Reference** `DESIGN.md` — a named, role-driven, ship-ready design-system handoff that AI agents build against without hallucinating. A three-phase pipeline runs through an embedded Playwright crawler (EXTRACT), a fidelity-checked markdown writer (WRITE), and a hex-and-section validator (VALIDATE), with an optional REPORT phase for visual artifacts.

The skill is the **extraction and format-fidelity engine** of the `sk-design-*` family. It captures what already exists. Sibling `interface` invents new distinctive direction; this skill produces the authoritative ground-truth reference those transports and skills consume.

## OVERVIEW

Use this catalog as the inventory for the live `md-generator` surface. The numbered sections below group the skill by capability area so readers can move from a top-level summary into the per-feature detail without losing the pipeline context.

The capability surface has one hard prerequisite and four phases. Everything depends on a **tool installation**: `cd backend && npm install && npx playwright install chromium`. From there the **extract** phase crawls a live URL across five viewports and emits verbatim `tokens.json`. The **cluster** phase classifies every token L1 through L4 for stability gating. The **write** phase produces the v3 Style Reference `DESIGN.md` — pre-rendering the value sections (Tokens — Colors, Spacing & Shapes, Surfaces, Quick Start) deterministically from `tokens.json` and writing prose only. The **validate** phase checks hex accuracy, v3 section completeness, and Quick-Start fidelity. An optional **report** phase renders visual HTML previews and proof artifacts. The **feature-extractors** area covers six per-feature detectors that run during extraction, and the **interaction-capture** area records component states (`--with-interaction`) for component state characterization.

### Capability areas

| Capability area | What it does | Feature |
|---|---|---|
| Extract | Crawls a live URL across 5 viewports, collects computed CSS, emits tokens.json | [Extract](#extract-1) |
| Cluster and classify | OKLCH color clustering and L1-L4 stability classification on extracted tokens | [Cluster and classify](#cluster-and-classify-1) |
| Write DESIGN file | Composes the v3 Style Reference as a DESIGN markdown file, pasting deterministic value sections (formatters-v3.ts) and writing prose only | [Write DESIGN.md](feature-catalog-write-design-md.md#write-designmd) |
| Validate | Checks hex accuracy against tokens.json, v3 section completeness, and Quick-Start fidelity | [Validate](feature-catalog-validate.md#validate) |
| Report and preview | Generates HTML report, visual preview, and proof artifacts | [Report and preview](#report-and-preview-1) |
| Feature extractors | Per-feature detection: accessibility, dark mode, framework, icons, motion, design boundary | [Feature extractors](feature-catalog-feature-extractors.md#feature-extractors) |
| Interaction capture | Records hover/focus/active/disabled component states (`--with-interaction`) for the v3 Components section | [Interaction Capture](feature-catalog-interaction-capture.md#interaction-capture) |

## EXTRACT

#### Description

Crawls a live URL across five viewports with Playwright, collects computed CSS values, runs per-feature detectors, and writes `tokens.json` — the entry point everything downstream depends on.

#### Current Reality

- Five viewports from mobile (375px) through wide desktop (1440px).
- Computed color, typography, shadow, radius, spacing, and CSS variable collection.
- Dark-mode palette detection via `prefers-color-scheme` media query and class/attribute toggles.
- Per-feature detectors run inline during extraction (accessibility, framework, icons, motion), including per-page async accessibility (page language, skip-link, tab-order, alt-text coverage, reduced-motion support).
- Output written to `<--output>/tokens.json`.
- Interaction capture (hover/focus/active state styles) runs by DEFAULT; `--fast-no-interaction` (or `--no-interaction`) opts out for speed. `--fast` reduces crawl depth while still capturing states; `--with-interaction` remains accepted (now the default).
- If Playwright cannot reach the URL or the page emits no measurable CSS, the extractor exits with an error.

#### Source Files

See [Extract](#extract-1) for the crawl model, extraction flags, and the tokens.json schema.

### Extract

Crawl a live URL across five viewports with Playwright, collect computed CSS values, run per-feature detectors, and emit verbatim tokens.json.

**Extract (extract.ts / crawl.ts)**

Crawl a live URL across five viewports with Playwright, collect computed CSS values, run per-feature detectors, and emit verbatim tokens.json.

Crawls a live URL across five responsive viewports, collects every computed CSS value the page actually renders, and writes `tokens.json`. This is the entry point of the three-phase pipeline: everything downstream depends on a clean, full extraction. The extractor runs Playwright with Chromium, reads `getComputedStyle` on sampled elements, and tags each token with its source viewport, DOM selector path, and pixel context. Six per-feature detectors run inline during the crawl to enrich the token set with accessibility data, dark-mode information, framework markers, icon-system signatures, motion tokens, and design-boundary classifications.

#### How It Works

##### Crawl orchestration

The orchestrator (`extract.ts`) accepts a URL and dispatch flags, then hands off to the crawl engine (`crawl.ts`). Playwright launches headless Chromium and navigates the target URL. The crawl spiders sub-pages from the same origin (default 8 pages; `--fast` reduces crawl depth to `maxPages = 5`; configurable via `--max-pages` and `--concurrency`). Each page is sampled at five viewport widths: 375px, 640px, 768px, 1024px, and 1440px. At each viewport, the DOM collector walks the rendered element tree and triggers `dom-collector.ts`.

##### Interaction capture flags

Interaction state capture (hover, focus, active, disabled) runs by default: `extract.ts` sets `noInteraction = false`, so the extractor captures interaction states unless told to skip. Opt out with `--no-interaction` or `--fast-no-interaction`. `--with-interaction` is still accepted but is now redundant — it requests the behavior that is already the default. `--fast` reduces crawl depth (`maxPages = 5`) but STILL captures interaction; `--fast-no-interaction` is the combined fast-crawl-and-skip-interaction mode (the old `--fast` behavior). The full interaction-capture surface is documented in [Interaction Capture](feature-catalog-interaction-capture.md#interaction-capture).

##### DOM collection and CSS analysis

`dom-collector.ts` identifies elements that carry design-significant computed styles: headings, buttons, cards, inputs, navigation, badges, icons, and distinct structural containers. For each selected element, it passes the computed `CSSStyleDeclaration` to `css-analyzer.ts`. The CSS analyzer extracts the values used downstream:

- **Colors**: `color`, `background-color`, `border-color`, `box-shadow` rgba values, gradient endpoints.
- **Typography**: `font-family`, `font-size`, `font-weight`, `line-height`, `letter-spacing`.
- **Shadows**: `box-shadow` with rgba breakdown.
- **Radii**: `border-radius`.
- **Spacing**: `padding`, `margin`, `gap`.
- **CSS custom properties**: all `--*` variables reachable from `getComputedStyle`.

All values are recorded verbatim from the computed style -- no rounding, no normalization.

##### Per-feature detectors

During the crawl, six detectors run inline and write their findings into the token structure:

- `a11y-extract.ts` calculates contrast ratios between sampled text/background pairs, records focus-ring styles, and measures touch-target dimensions. A per-page async pass also extracts page language, skip-link presence, tab order, alt-text coverage, and reduced-motion support to enrich the §9 Accessibility data.
- `dark-mode-detect.ts` probes `prefers-color-scheme` media queries, looks for `.dark` / `[data-theme="dark"]` class/attribute toggles, and records variable-value diffs between light and dark modes.
- `framework-detect.ts` scans for Tailwind class prefixes, Bootstrap grid markers, and custom CSS variable systems.
- `icon-detect.ts` inspects SVG elements and icon-font usage to identify library signatures (Heroicons v2, Lucide, Font Awesome, custom SVG) and records stroke weights and grid sizes.
- `motion-extract.ts` reads `transition` and `animation` computed properties and records durations, easing functions, and element-specific choreography.
- `design-boundary-detect.ts` distinguishes stable design-system tokens from image-derived, hero-gradient, and one-off content values.

##### Output

The extraction writes `<--output>/tokens.json` (a flat JSON file with structured token arrays), plus viewport screenshots and an extraction report. The JSON is the single source of truth for the WRITE and VALIDATE phases.

##### Failure modes

If Playwright cannot reach the URL, JavaScript rendering times out, or the page emits no measurable CSS, the extractor exits with an error. Do not retry in a loop; escalate the specific error, the URL, and whether the site requires authentication or blocks crawlers.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/extract.ts` | Script | Orchestrator entry point, dispatch flags, phase sequencing |
| `backend/scripts/crawl.ts` | Script | Playwright crawl engine, viewport sampling, page spidering |
| `backend/scripts/dom-collector.ts` | Script | DOM tree walker, element selection, computed-style readout |
| `backend/scripts/css-analyzer.ts` | Script | Computed CSS parsing, value extraction, token assignment |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../manual-testing-playbook/extract/live-extraction.md` | Manual playbook | Live extraction end-to-end scenario — confirms extract.ts produces a valid, non-empty tokens.json |
| `../manual-testing-playbook/escalation/anti-bot-escalation.md` | Manual playbook | Anti-bot crawl escalation scenario — confirms blocked crawls never fabricate tokens |
| (no automated test) | Automated test | Covered by the manual playbook scenarios |

#### Related

- [references/extraction-workflow.md](extraction-workflow.md) — the three-phase operational guide
- [references/troubleshooting.md](troubleshooting.md) — failure modes and fixes
- [Cluster and classify](#cluster-and-classify-1) — the clustering and stability-classification phase that consumes extract output

## CLUSTER AND CLASSIFY

#### Description

Transforms raw color data from `tokens.json` into stability-classified tokens via OKLCH color-space clustering and L1-L4 classification, gating which tokens enter DESIGN.md.

#### Current Reality

- OKLCH color space clustering groups visually similar colors into named roles following the taxonomy in `references/color-role-taxonomy.md`.
- L1 (permanent, brand-level) and L2 (system, component-level) tokens populate the main DESIGN.md sections.
- L3 (campaign, temporary) tokens enter with a "Subject to change" annotation.
- L4 (content, one-off, image-derived) tokens are excluded entirely.
- Boundary tokens are assigned the higher (more restrictive) class.
- Coverage-election pre-gate: a color present on under 30% of crawled pages is capped at L3 (campaign) even when its frequency would otherwise elect it to L1/L2 — a high-frequency color confined to a single page is not a system-wide token.
- The classification is deterministic; token gating drives the write phase.
- Incremental extraction: `mergeTokenSets` (exported from `cluster.ts`) merges a prior `tokens.json` with a fresh run when extraction is invoked with `--merge-with`, deduplicating and re-clustering the combined set.

#### Source Files

See [Cluster and classify](#cluster-and-classify-1) for the OKLCH clustering algorithm, the stability-classification heuristic, and the boundary-disambiguation rule.

### Cluster and classify

OKLCH color space clustering groups extracted colors into named roles, and L1-L4 stability classification gates which tokens enter DESIGN.md.

**Cluster and classify (cluster.ts / types.ts)**

OKLCH color space clustering groups extracted colors into named roles, and L1-L4 stability classification gates which tokens enter DESIGN.md.

Transforms the raw color data from `tokens.json` into a stability-gated token set ready for DESIGN.md composition. Colors are clustered in the OKLCH color space into named roles (brand, semantic, surface, border, text, interactive). Each token then receives an L1 through L4 stability classification that governs whether and where it appears in the final document. This is the gating stage between raw extraction and publication: colors without a classification cannot reach DESIGN.md.

#### How It Works

##### OKLCH color clustering

`cluster.ts` reads the extracted color tokens and converts each hex value to OKLCH coordinates (lightness, chroma, hue). Colors within a defined perceptual-distance threshold are grouped into a shared role. The algorithm avoids splitting visually identical colors across roles and keeps the role count manageable for DESIGN.md authoring. Roles follow the taxonomy in `references/color-role-taxonomy.md`: brand colors, semantic role colors (success, error, warning, info), surface colors, border colors, text ladder colors, and interactive-state colors.

##### Stability classification (L1-L4)

After clustering, each token receives a stability class. The heuristic is deterministic and defined in `types.ts`:

- **L1 (Permanent)**: colors that appear at high frequency with low variance across pages and viewports. Logo colors, brand-defining typefaces, core border radii. These represent brand identity that rarely changes.
- **L2 (System)**: semantic colors, spacing scale values, shadow tokens, typography hierarchy values. These represent the stable design system.
- **L3 (Campaign)**: hero-section gradient endpoints, seasonal accent colors, launch-specific background treatments. These are temporary and tagged with the extraction date.
- **L4 (Content)**: colors derived from images, hero photographs, product thumbnails, or single-use text treatments. These are one-off values that do not represent a design rule.

##### Coverage-election pre-gate

Before boundary disambiguation, a coverage gate caps low-reach colors. A color appearing on under 30% of the crawled pages is treated as a one-off rather than a site-wide system color: even when its frequency would otherwise elect it to L1 (permanent) or L2 (system), it is capped at L3 (campaign). This stops a single-page or hero-only color from being promoted into the main sections on frequency alone.

##### Boundary disambiguation

When a token straddles the L2/L3 or L3/L4 boundary, the classifier assigns the higher (more restrictive) class. An L2/L3 boundary token becomes L3; an L3/L4 boundary token becomes L4 and is excluded. Tokens on the L1/L2 boundary become L2. This conservative rule prevents campaign colors from leaking into main sections and content colors from appearing at all.

##### DESIGN.md gating

The classification drives the write-phase gating:

- L1 and L2 tokens populate the main token sections.
- L3 tokens appear in the `Current Campaign Colors` sub-table with a "Subject to change" annotation.
- L4 tokens are excluded entirely from DESIGN.md.

##### Incremental extraction

`mergeTokenSets` (exported from `cluster.ts`) supports incremental extraction: when `extract.ts` runs with `--merge-with <prior-tokens.json>`, the prior token set is merged with the fresh run, deduplicated, and re-clustered so a re-crawl refines rather than replaces the existing tokens.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/cluster.ts` | Script | OKLCH color space clustering engine, role assignment, stability heuristic |
| `backend/scripts/types.ts` | Shared | Token type definitions, L1-L4 classification enum, interface contracts |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `backend/tests/cluster.test.ts` | Automated test | Color parsing, px-value extraction, and cluster classification unit tests |

#### Related

- [references/color-role-taxonomy.md](color-role-taxonomy.md) — color role naming conventions and hierarchy
- [Extract](#extract-1) — the extraction phase that produces tokens consumed by the cluster
- [Write DESIGN.md](feature-catalog-write-design-md.md#write-designmd) — the write phase that applies stability gating

## WRITE DESIGN.MD

#### Description

Produces the v3 Style Reference `DESIGN.md` from `tokens.json` — a named, role-driven, ship-ready handoff — under the cardinal fidelity rule: every hex, pixel, font-weight, shadow, radius, and spacing value copied verbatim, with no estimation, rounding, or invention.

#### Current Reality

- The output is a v3 **Style Reference** (named colour tokens with `--color-<slug>` + roles, per-font Typography + a semantic Type Scale, Tokens — Spacing & Shapes, named Components, Do's and Don'ts, Surfaces, Elevation, Imagery, Layout, Agent Prompt Guide, Similar Brands, and a Quick Start CSS + Tailwind block) — not the old v2 17-section extraction report.
- Hex codes in 6-digit lowercase only (`#1a1a2e`, never `#1A1A2E`, `#333`, `rgb()`, or `hsl()`).
- L1 and L2 colours populate the main token table. L3 colours appear only in the "Current Campaign Colors (Subject to change)" sub-table. L4 tokens absent.
- Elevation renders FLAT when there are 0 shadow tokens (it states how depth is achieved instead — border contrast, whitespace — never "gradient-as-depth").
- Voice is named, confident, and restrained: evocative colour names and roles, inferred Similar Brands. No frequency dumps, no "div"/"Variant-N", no extractor-internal var names, and no false systems the data contradicts.
- The write-phase prompt template (`assets/design-md-prompt-template.md`) and cardinal rules card (`assets/cardinal-rules-card.md`) front-load the fidelity contract.
- The authoring boundary keeps that contract legible by origin: only measured values (present in `tokens.json`) enter the token tables and they enter unlabeled, brief-provided values stay in prose as a stated intent, inferred claims carry `[INFERRED]` and cite a measured token, absent values are stamped or omitted. `references/authoring-boundary.md` draws the line and `assets/source-of-truth-router-card.md` sorts each value before writing. The boundary adds no capability and authoring from a brief alone is forward-authoring, out of scope for this mode.
- The writer loads the v3 section spec from `references/design-md-format.md` and voice rules from `references/writing-style-guide.md` before composing.
- Doc-as-view: the value-bearing sections Tokens — Colors, Tokens — Spacing & Shapes, Surfaces, and Quick Start are rendered DETERMINISTICALLY from tokens by `backend/scripts/formatters-v3.ts` (a hue+lightness colour namer keeps the Name, token slug, and Quick Start mutually consistent — no AI on the value surface). `backend/scripts/build-write-prompt.ts` pre-renders those sections plus a FACTS block of locked values; the WRITE phase runs it first, pastes the pre-rendered tables unchanged, and writes prose only.
- Sections are honest about absence: Elevation states the system is flat when there are no shadows, conditional sections with no backing data are stamped ABSENT rather than invented, and every value the prose states comes from a pre-rendered section or the FACTS block — never invented or concretized.

#### Source Files

See [Write DESIGN.md](feature-catalog-write-design-md.md#write-designmd) for the cardinal fidelity rule, the v3 Style Reference contract, the doc-as-view v3 emitters, and the write-phase prompt template.

### Write DESIGN.md

Compose the v3 Style Reference DESIGN.md from tokens.json, pasting deterministic value sections (formatters-v3.ts) and writing prose only, under the cardinal fidelity rule.

See [feature-catalog-write-design-md.md](feature-catalog-write-design-md.md#write-designmd)

## VALIDATE

#### Description

Confirms every hex in DESIGN.md traces to `tokens.json`, the required v3 Style Reference sections are present, the Quick Start is faithful (every hex traces to tokens, `--page-max-width` matches), prose claims are token-backed, and no format violations exist — the gating step before any completion claim.

#### Current Reality

- The validator is v3-schema-aware: it detects the v3 Style Reference (by the `## Tokens — Colors` heading or a `— Style Reference` header) and checks the v3 required-section set (Tokens — Colors/Typography/Spacing & Shapes, Components, Do's and Don'ts, Surfaces, Elevation, Layout, Agent Prompt Guide, Similar Brands, Quick Start). It still recognizes the legacy v1/v2 schemas for older docs.
- Hex-accuracy check cross-references every hex in DESIGN.md against `tokens.colorTokens[].hex` and `tokens.cssVariables[].value`.
- Quick-Start fidelity check (`checkQuickStartFidelity`): every hex in the Quick Start block must trace to `tokens.colorTokens` (a phantom Quick Start hex is a failure), and a `--page-max-width` that disagrees with `tokens.spacingSystem.maxContentWidth` is flagged — the precise backstop for the "100rem where tokens say 100%" fabrication class.
- Hex casing check flags uppercase hex, 3-digit shortcuts, `rgb()`, and `hsl()` as format violations.
- Phantom-color detection flags hex values in DESIGN.md with no token source.
- Prose-discipline check (WARNING-tier): flags interpretive-fabrication phrases ("gradient-as-depth", "unlike most systems", "replaces shadow elevation") and a "focus is consistent" claim unbacked by captured focus styles.
- Dual score: a `valuesScore` (hex/section/format fidelity) and a separate `claimsScore` (prose provenance), so invented prose cannot hide behind verbatim hexes. The verdict passes only with zero hard failures in the `target`, `schema` and `provenance` categories, and both scores print as information.
- Four escalation conditions require human judgment rather than automated correction.

#### Source Files

See [Validate](feature-catalog-validate.md#validate) for the validation rules, the score model, and the escalation triggers.

### Validate

Check hex accuracy against tokens.json, confirm v3 Style Reference section completeness, verify Quick-Start fidelity, detect hex-format violations, and flag phantom colors.

See [feature-catalog-validate.md](feature-catalog-validate.md#validate)

## REPORT AND PREVIEW

#### Description

Optional post-validation phase that renders visual artifacts — HTML report, CSS visual preview, and fidelity proof — from a DESIGN.md + tokens.json pair for human review and team handoff.

#### Current Reality

- `report-gen.ts` produces an HTML report with token-to-section provenance and occurrence counts.
- `preview-gen.ts` renders a visual CSS preview of the design system colors, type, shadows, and spacing.
- `proof.ts` takes a URL and tokens.json and produces a fidelity proof artifact comparing live extraction against the token set.
- All three scripts write to a user-specified output directory as standalone browser-viewable files.

#### Source Files

See [Report and preview](#report-and-preview-1) for the report schema, preview rendering, and proof artifact format.

### Report and preview

Generate HTML reports, visual previews, and proof artifacts from a DESIGN.md + tokens.json pair for human review and team handoff.

**Report and preview (report-gen.ts / preview-gen.ts / proof.ts)**

Generate HTML reports, visual previews, and proof artifacts from a DESIGN.md + tokens.json pair for human review and team handoff.

Renders visual artifacts from a validated DESIGN.md + tokens.json pair. Three scripts cover distinct review needs: a token-to-section HTML report for provenance auditing, a CSS visual preview that renders the design system as styled HTML, and a fidelity proof that compares live extraction against the token set. These outputs serve human review, team handoff, and stakeholder sign-off. All three scripts take `tokens.json` as their first argument and write to an output directory.

#### How It Works

##### HTML report (report-gen.ts)

```bash
npx ts-node scripts/report-gen.ts <--output>/tokens.json <output-dir> <DESIGN.md>
```

Produces an HTML file that maps every token to its DESIGN.md section. The report shows:

- Token provenance: which section of DESIGN.md each token flows into.
- Occurrence counts: how many times each color, spacing value, or shadow appears across the crawled pages.
- Section coverage: which DESIGN.md sections received tokens and which are empty.
- Stability-class distribution: L1 through L4 token counts with gating rationale.

The report is a single HTML file with embedded CSS, designed for browser viewing without a local server.

##### Visual preview (preview-gen.ts)

```bash
npx ts-node scripts/preview-gen.ts <--output>/tokens.json <output-dir>
```

Renders the design system as styled HTML: color swatches with hex labels and role names, typography samples at each hierarchy level with actual font-family, size, weight, line-height, and letter-spacing applied, shadow examples rendered as layered boxes, spacing scale visualized as proportional bars, and border radius examples. The preview uses the exact values from `tokens.json` -- every rendered element reflects measured CSS, not approximations.

##### Fidelity proof (proof.ts)

```bash
npx ts-node scripts/proof.ts <url> <--output>/tokens.json
```

Takes the original extraction URL and the token set, then produces a proof artifact that compares the live page against the extracted values. This catches changes to the source site between extraction and review. The proof highlights any value that would now extract differently, giving reviewers confidence that the DESIGN.md still represents the live site.

##### Output paths

All three scripts resolve their output directory through the shared output-policy module, which requires it to live inside a spec folder or an approved sandbox. They do not silently overwrite existing artifacts: if `report.html`, `preview.html`, `proof.html`, or `proof-data.json` already exists at the target path, the script refuses and exits with an error. Pass `--force` to accept the overwrite explicitly (e.g. `npx ts-node scripts/report-gen.ts <tokens.json> <output-dir> --force`). The HTML report and visual preview are standalone browser-viewable files. The proof artifact is a structured comparison document.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/report-gen.ts` | Script | Token-to-section HTML report generator |
| `backend/scripts/preview-gen.ts` | Script | Visual CSS preview renderer |
| `backend/scripts/proof.ts` | Script | Fidelity proof artifact generator |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../manual-testing-playbook/report/report-generation.md` | Manual playbook | Report and preview generation scenario (REPORT-001) — runs report-gen, preview-gen, and proof and confirms each emits its artifact |
| `backend/tests/report-preview-overwrite.test.ts` | Automated test | Overwrite-guard behavior (refuses without `--force`, succeeds with it) and a CSS-value-injection integration check for both report-gen and preview-gen |
| `backend/tests/render-safety.test.ts` | Automated test | Unit coverage for the CSS-value sanitizers (`safeColor`/`safeLength`/`safeShadow`/etc.) both scripts route source-derived style values through |

#### Related

- [Validate](feature-catalog-validate.md#validate) — the validation phase that precedes report generation
- [references/extraction-workflow.md](extraction-workflow.md) — the full pipeline including report as Phase 4

## FEATURE EXTRACTORS

#### Description

Six per-feature detectors that run inline during extraction, each targeting a specific design-system dimension — accessibility, dark mode, framework, icons, motion, and design boundary — enriching `tokens.json` with structured metadata.

#### Current Reality

- **Accessibility** (`a11y-extract.ts`): captures contrast ratios, focus indicator styles, touch-target sizes, ARIA patterns.
- **Dark mode** (`dark-mode-detect.ts`): detects `prefers-color-scheme` media queries, class/attribute dark toggles, and records variable diffs between light and dark.
- **Framework** (`framework-detect.ts`): identifies CSS framework markers (Tailwind, Bootstrap, custom CSS variables).
- **Icons** (`icon-detect.ts`): detects icon library signatures (Heroicons, Lucide, Font Awesome, custom SVG), stroke weights, and grid sizes.
- **Motion** (`motion-extract.ts`): captures transition durations, easing functions, and enter/exit choreography.
- **Design boundary** (`design-boundary-detect.ts`): distinguishes design-system tokens from content-level values to aid L3/L4 boundary classification.
- Every detector that finds no data records the absence rather than inventing values.

#### Source Files

See [Feature extractors](feature-catalog-feature-extractors.md#feature-extractors) for each detector's extraction method, the token-schema fields it populates, and the absence-reporting rule.

### Feature extractors

Per-feature detection run inline during extraction: accessibility, dark mode, CSS framework, icon system, motion tokens, and design boundary.

See [feature-catalog-feature-extractors.md](feature-catalog-feature-extractors.md#feature-extractors)

## INTERACTION CAPTURE

#### Description

Captures hover, focus, active, and disabled component states when extraction runs with `--with-interaction`, producing the state data the v3 Components section uses to characterize hover/focus/active styling per named component.

#### Current Reality

- Runs by DEFAULT during extraction; `--fast-no-interaction` (or `--no-interaction`) opts out. `--with-interaction` remains accepted but is now the default.
- `captureInteractions()` drives a real page, triggering hover, focus, active, and disabled states and recording the resulting computed styles per component.
- The captured state data feeds the v3 Components section (hover/focus/active states per named component, only when actually captured) and the validator's focus-consistency provenance check.
- State tokens are classified L3 (interaction states are component-specific) and feed the accessibility focus-indicator data.
- A component with no distinct state styling records the absence rather than inventing a state.

#### Source Files

See [Interaction Capture](feature-catalog-interaction-capture.md#interaction-capture) for the interaction-capture method, the state-matrix schema, and the `--with-interaction` flag contract.

### Interaction Capture

Capture hover, focus, active, and disabled component states from a live page; detect loading, empty, and error states; produce interaction diffs that are folded into the tokens.json component variants the v3 writer turns into Components interaction states.

See [feature-catalog-interaction-capture.md](feature-catalog-interaction-capture.md#interaction-capture)

## PROCEDURE CARDS

#### Description

One private card supports measured-extraction planning after the public `md-generator` mode is selected: design system extraction. It is the only card in the `sk-design` family attached to a mutating mode.

#### Current Reality

The mode cites the card when the request asks to extract tokens, capture CSS, generate `DESIGN.md`, or ground work in a live site, source design system, screenshot, or brand reference. The card grants no permission beyond the mode's existing extraction pipeline, and every reported value traces to source evidence or is labeled absent.

#### Source Files

See [Md-Generator Procedure Card Inventory](#md-generator-procedure-card-inventory) for the card definition, tool boundary, and conflict rule.

### Md-Generator Procedure Card Inventory

Current-state inventory of the one private design-md-generator procedure card and its mutating-mode tool boundary.

Current-state inventory of the one private design-md-generator procedure card and its mutating-mode tool boundary.

`design-md-generator` has one private procedure card selected after the public mode is chosen: `design-system-extraction.md`.

It is the only card in the `sk-design` family attached to a mutating mode, since `design-md-generator` is the sole design mode with an existing extraction pipeline.

#### How It Works

The card adapts measured source design data into a faithful Style Reference workflow when the user asks to extract tokens, capture CSS, generate `DESIGN.md`, or ground future work in a live site, source design system, screenshot, or brand reference. It produces a measured extraction plan or generated reference containing colors, typography, spacing, radii, shadows, additional tokens, source list, gaps, and inconsistencies, and every reported value traces to source evidence or is explicitly labeled absent.

##### Tool Boundary

The card grants no additional permission beyond the mode's existing extraction pipeline. When no measurable source exists and the user wants values decided from a brief instead, the card routes to `sk-code-frontend` through the `sk-code` hub.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-md-generator/procedures/design-system-extraction.md` | Shared | Design-system-extraction card: purpose, tool boundary, procedure, and conflict rule. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-md-generator/manual-testing-playbook/manual-testing-playbook.md` | Manual playbook | Exercises measured extraction scenarios against the live mode. |

#### Related

- [Extract](#extract-1) - Extraction pipeline the card's tool boundary is scoped to.
- [Validate](feature-catalog-validate.md#validate) - Validation gate the card's output must still pass.
