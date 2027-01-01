---
title: "md-generator: Extraction"
description: "Feature catalog for feature extractors and interaction capture."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "feature extractor"
  - "accessibility detection"
  - "dark mode detection"
  - "icon system detection"
  - "framework detection"
  - "motion token extraction"
  - "capture interaction states"
  - "--fast-no-interaction flag"
  - "state matrix generation"
  - "hover focus active capture"
  - "interaction-capture.ts"
---

# md-generator: Extraction

[All features](feature-catalog.md) · [Feature extractors](#feature-extractors) · [Interaction Capture](#interaction-capture) · [Extract](#extract) · [Cluster and classify](#cluster-and-classify)

---

## Feature extractors

Use this to understand the six detectors that run during extraction. Each detector measures one part of the design system and writes the result into the extraction output.

### How it works

#### Where the findings go

- Six detectors run inline during the extraction phase. Each targets a specific design-system dimension.
- They enrich the extraction output with structured metadata that the write and validate phases consume.
- Each detector writes into its own field of the output schema.
- Five detectors write into `tokens.json`: `a11yTokens`, `darkMode`, `meta.framework`, `iconSystem`, `motionSystem`.
- The design-boundary detector writes into the sibling `extraction-report.json` (`designBoundary`) and feeds the L3/L4 stability classification.
- The detectors are the source of truth for the v3 Style Reference sections that depend on conditional data: dark mode, accessibility, icons, motion and the framework markers in the file header.

#### Accessibility detector (a11y-extract.ts)

- Samples text and background color pairs from heading, body, button, link and input elements.
- Calculates WCAG 2.1 contrast ratios for each pair.
- Records observed focus-ring styles (`outline`, `box-shadow` focus indicators).
- Records touch-target dimensions (minimum button height, minimum link padding).
- Records ARIA attribute patterns (`aria-label`, `aria-expanded`, `aria-disabled`, `aria-live`).
- A per-page async pass also fills page language (`langAttribute`), skip-link presence (`skipLinkDetected`), tab order (`tabOrder`), alt-text coverage (`altTextCoverage`) and reduced-motion support. These fields were previously null.
- The focus indicator carries an honest `captured` boolean. When no focus styles were captured it reports `captured: false` and `consistent: false` rather than fabricating a consistent result on empty data.
- Writes into `tokens.json` `a11yTokens` with the contrast-ratio table, focus-indicator CSS (plus its `captured`/`consistent` flags), touch-target px measurements, the async page-level a11y fields and ARIA-usage flags.

#### Dark-mode detector (dark-mode-detect.ts)

- Probes three dark-mode triggers: `prefers-color-scheme: dark` media queries in stylesheets, `.dark` class on `<html>` or `<body>` and `data-theme="dark"` attribute patterns.
- When dark mode is detected, captures the variable-value diffs between light and dark modes for every CSS custom property that changes.
- Records the detection method, trigger mechanism and transition behavior.
- Writes into `tokens.json` `darkMode` with a `supported` boolean, variable-diff table and detection-source notes.

#### Framework detector (framework-detect.ts)

- Scans for CSS framework markers: Tailwind utility class prefixes (`bg-`, `text-`, `p-`, `m-`, `flex`, `grid`), Bootstrap component classes (`btn`, `card`, `navbar`, `container`) and custom CSS variable systems (variable count, prefix conventions).
- Identifies the dominant framework and writes into `tokens.json` `meta.framework`.
- The detection result appears in the DESIGN.md file header comment.

#### Icon detector (icon-detect.ts)

- Inspects SVG elements and icon-font markup to identify the icon library.
- Matches library signatures: Heroicons v2 (24px viewBox with 1.5px stroke), Lucide (24px viewBox with specific path patterns), Font Awesome (class prefix `fa-`) and custom SVG.
- Records stroke weight, grid size and style (outlined, filled, duo-tone).
- Measures icon sizing distribution with frequency counts.
- Writes into `tokens.json` `iconSystem`.

#### Motion detector (motion-extract.ts)

- Reads `transition` and `animation` computed properties from sampled interactive elements: buttons, links, cards, modals and dropdowns.
- Records duration values (ms), easing functions (cubic-bezier or keyword) and element-specific choreography (fade-in, translate, scale).
- Captures `prefers-reduced-motion` media query presence.
- Writes into `tokens.json` `motionSystem` with duration scale, easing-function list, enter/exit pattern descriptions and reduced-motion support flag.

#### Design-boundary detector (design-boundary-detect.ts)

- Distinguishes stable design-system tokens from content-level, image-derived and one-off values.
- Analyzes token occurrence patterns across pages and viewports. Tokens with high frequency and low variance across pages are classified as system-level. Tokens appearing on a single page or tied to image content are flagged as content-level.
- Writes the `designBoundary` summary (`relationship`, `overallSimilarity`, `dimensionScores`) into the sibling `extraction-report.json`, not `tokens.json`.
- Feeds the L3/L4 stability classification in the cluster phase.

#### Absence reporting

- The DESIGN.md write phase reads the absence results and produces honest absence notes, for example "No icon system was detected in the extraction data". It does this rather than omitting sections or inventing values.

#### Tests

- There is no automated test for the detectors. The manual playbook scenario covers them.

### Limits

- `iconSystem` is null when fewer than 3 SVGs are found.
- `motionSystem` is null when no transitions or animations exist.
- When no dark mode is detected, `supported` is `false` and the DESIGN.md dark-mode section is omitted.
- A detector that finds no data records a minimal absence result such as `darkMode.supported = false`. It never fabricates values.

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/a11y-extract.ts` | Code | Contrast-ratio calculator, focus-indicator capture, touch-target measurement, ARIA detection |
| `backend/scripts/dark-mode-detect.ts` | Code | Media-query probe, class/attribute toggle detection, variable-diff recorder |
| `backend/scripts/framework-detect.ts` | Code | CSS framework class scanning, custom-variable analysis |
| `backend/scripts/icon-detect.ts` | Code | SVG inspection, library-signature matching, stroke-weight and grid-size capture |
| `backend/scripts/motion-extract.ts` | Code | Transition/animation reading, easing-function capture, choreography detection, reduced-motion check |
| `backend/scripts/design-boundary-detect.ts` | Code | System-vs-content token classification, cross-page frequency analysis |
| `manual-testing-playbook/dark-mode/dark-mode-gate.md` | Playbook | Dark-mode gate scenario. Confirms section 2.5 appears only when a dark palette is detected and is never fabricated |

### Related

- [Extract](#extract): the extraction phase where these detectors run inline.
- [Cluster and classify](#cluster-and-classify): the stability classification that consumes design-boundary output.
- [Write DESIGN.md](features--write-and-validate.md#write-designmd): the write phase that gates sections on detector output (dark mode, a11y, icons, motion).

---

## Interaction Capture

Use this to see how buttons, links and inputs behave in their hover, focus, active and disabled states on a live page. A static crawl misses these states. Capture runs during extraction by default.

### How it works

#### Flag control

- Interaction capture is controlled by the interaction flags in `extract.ts`.
- The default is on: `noInteraction = false`, so capture runs unless you opt out.
- Pass `--no-interaction` or `--fast-no-interaction` to skip it.
- `--with-interaction` is still accepted but is now redundant. It requests the behavior that is already the default.
- `--fast` reduces crawl depth (`maxPages = 5`) but still captures interaction.
- `--fast-no-interaction` is the combined fast-crawl-and-skip-interaction mode. This was the old `--fast` behavior.

#### Element discovery

- The module queries the page for all elements matching an interactive selector: `button`, `a`, `input`, `select`, `textarea` and ARIA-role elements (`[role="button"]`, `[role="link"]`, `[role="tab"]`, `[role="menuitem"]`, `[role="checkbox"]`, `[role="radio"]`), plus any element with a positive `tabindex`.
- It deduplicates by CSS class prefix and limits discovery to 50 elements.

#### Per-element state capture

For each discovered element the module records the default computed style for ten CSS properties: `backgroundColor`, `color`, `borderColor`, `boxShadow`, `transform`, `opacity`, `outline`, `outlineOffset`, `textDecoration` and `cursor`. It then simulates each state and computes a style diff:

1. Hover: moves the mouse to the element center and reads the style after 300ms.
2. Focus-visible: presses Tab up to 20 times to reach the element via keyboard navigation and reads the style.
3. Focus: clicks the element and reads the style after 100ms.
4. Active: presses the mouse button on the element and reads the style while held.
5. Disabled: reads the style of elements with `disabled` or `aria-disabled="true"`.

Each state is restored before the next begins. The module also reads the computed `transition` property and classifies every element by component type (button, link, input, tab, menuitem, toggle and interactive).

- `captureInteractions()` drives a real page, triggering hover, focus, active and disabled states and recording the resulting computed styles per component.

#### State detection

Three detectors run after per-element capture. They detect loading, empty and error states through class-name patterns, ARIA attributes and text-content heuristics:

- Loading states: scans for class patterns (`loading`, `spinner`, `skeleton`, `shimmer`, `placeholder`), `[aria-busy="true"]` and `[role="progressbar"]`.
- Empty states: scans for class patterns (`empty`, `no-data`, `no-results`, `zero-state`, `empty-state`) and text patterns (`"no results"`, `"nothing here"` and `"get started"`).
- Error states: scans for class patterns (`error`, `invalid`, `danger`, `alert`), `[aria-invalid="true"]` and `[role="alert"]`.

#### Timeouts and resilience

- Per-element capture has a 2-second timeout. The full page has a 15-second timeout.
- Interrupted operations always attempt to restore the page to a clean state: blur the active element and move the mouse to 0,0.

#### Token output

- In memory, the `InteractionData` payload contains an array of `InteractionCapture` objects plus optional `loadingStates`, `emptyStates` and `errorStates` arrays.
- State tokens are classified L3 (interaction states are component-specific) and feed the accessibility focus-indicator data.
- The cluster phase keys these captures on `tag|classes`, matches them to component variants and persists only the matched per-variant diffs into `tokens.json`.
- The per-variant fields are `hoverChanges`, `focusVisibleChanges`, `focusChanges`, `activeChanges` and `disabledStyle` on each `components[].variants[]`.
- The v3 writer turns those variant fields into the hover, focus and active states described inside the named Components.

#### Validation enforcement

- In the v3 Style Reference there is no numbered §11 State Matrix. Interaction states are characterized inside the named `## Components` section, which `validate.ts` requires via `checkSectionCompleteness`.
- Because capture runs by default, most extractions populate component variants with real interaction diffs.
- The validator's `checkSectionCoverage` flags a section-coverage violation when the prose asserts interaction states the backing variant data does not support.

#### Tests

- There is no automated test for interaction capture. The manual playbook scenario covers it.

### Limits

- There is no top-level interaction block in `tokens.json`. An unmatched capture is dropped.
- When capture is skipped (via `--fast-no-interaction` or `--no-interaction`), the variant interaction fields are null and the Components section omits interaction states rather than fabricating them.
- A failed state capture is swallowed and the module continues to the next element. Loading, empty and error detection failures are also non-fatal.

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/interaction-capture.ts` | Code | Interactive element discovery, per-element state simulation (hover/focus/focus-visible/active/disabled), style-diff computation, loading/empty/error state detection |
| `manual-testing-playbook/interaction/interaction-state-matrix.md` | Playbook | Interaction capture end-to-end scenario. Confirms default-on capture folds interaction diffs into the tokens.json component variants the v3 writer turns into the Components interaction states |

### Related

- [Extract](#extract): the extraction orchestrator that runs interaction capture by default. Opt out with `--fast-no-interaction` or `--no-interaction`.
- [Feature extractors](#feature-extractors): the six per-feature detectors that run alongside interaction capture during extraction.

---

## Extract

Use this to turn a live URL into a token file. The crawl collects the CSS values the page actually renders. It is the entry point of the three-phase pipeline and everything downstream depends on a clean extraction.

**Example:** `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/extract.ts https://example.com --fast --output specs/<track>/<packet>/output`

### How it works

#### Crawl orchestration

- The orchestrator (`extract.ts`) accepts a URL and dispatch flags, then hands off to the crawl engine (`crawl.ts`).
- Playwright launches headless Chromium and navigates the target URL. The extractor reads `getComputedStyle` on sampled elements.
- It tags each token with its source viewport, DOM selector path and pixel context.
- The crawl spiders sub-pages from the same origin. The default is 8 pages. `--fast` reduces crawl depth to `maxPages = 5`. Depth is configurable via `--max-pages` and `--concurrency`.
- Each page is sampled at five viewport widths: 375px, 640px, 768px, 1024px and 1440px.
- At each viewport, the DOM collector walks the rendered element tree and triggers `dom-collector.ts`.

#### Interaction capture flags

- Interaction state capture (hover, focus, active, disabled) runs by default: `extract.ts` sets `noInteraction = false`, so the extractor captures interaction states unless told to skip.
- Opt out with `--no-interaction` or `--fast-no-interaction`.
- `--with-interaction` is still accepted but is now redundant. It requests the behavior that is already the default.
- `--fast` reduces crawl depth (`maxPages = 5`) but still captures interaction. `--fast-no-interaction` is the combined fast-crawl-and-skip-interaction mode (the old `--fast` behavior).
- The full interaction-capture surface is documented in [Interaction Capture](#interaction-capture).

#### DOM collection and CSS analysis

- `dom-collector.ts` identifies elements that carry design-significant computed styles: headings, buttons, cards, inputs, navigation, badges, icons and distinct structural containers.
- For each selected element, it passes the computed `CSSStyleDeclaration` to `css-analyzer.ts`.

The CSS analyzer extracts the values used downstream:

- Colors: `color`, `background-color`, `border-color`, `box-shadow` rgba values and gradient endpoints.
- Typography: `font-family`, `font-size`, `font-weight`, `line-height`, `letter-spacing`.
- Shadows: `box-shadow` with rgba breakdown.
- Radii: `border-radius`.
- Spacing: `padding`, `margin`, `gap`.
- CSS custom properties: all `--*` variables reachable from `getComputedStyle`.

All values are recorded verbatim from the computed style. No rounding, no normalization.

#### Per-feature detectors

During the crawl, six detectors run inline and write their findings into the token structure. They enrich the token set with accessibility data, dark-mode information, framework markers, icon-system signatures, motion tokens and design-boundary classifications:

- `a11y-extract.ts` calculates contrast ratios between sampled text/background pairs, records focus-ring styles and measures touch-target dimensions. A per-page async pass also extracts page language, skip-link presence, tab order, alt-text coverage and reduced-motion support to enrich the §9 Accessibility data.
- `dark-mode-detect.ts` probes `prefers-color-scheme` media queries, looks for `.dark` / `[data-theme="dark"]` class/attribute toggles and records variable-value diffs between light and dark modes.
- `framework-detect.ts` scans for Tailwind class prefixes, Bootstrap grid markers and custom CSS variable systems.
- `icon-detect.ts` inspects SVG elements and icon-font usage to identify library signatures (Heroicons v2, Lucide, Font Awesome and custom SVG) and records stroke weights and grid sizes.
- `motion-extract.ts` reads `transition` and `animation` computed properties and records durations, easing functions and element-specific choreography.
- `design-boundary-detect.ts` distinguishes stable design-system tokens from image-derived, hero-gradient and one-off content values.

#### Output

- The extraction writes `<--output>/tokens.json`, a flat JSON file with structured token arrays, plus viewport screenshots and an extraction report.
- The JSON is the single source of truth for the WRITE and VALIDATE phases.

#### Tests

- There is no automated test for the extract phase. The manual playbook scenarios cover it.

### Limits

- If Playwright cannot reach the URL, JavaScript rendering times out, or the page emits no measurable CSS, the extractor exits with an error.
- Do not retry in a loop. Escalate the specific error, the URL and whether the site requires authentication or blocks crawlers.

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/extract.ts` | Code | Orchestrator entry point, dispatch flags, phase sequencing |
| `backend/scripts/crawl.ts` | Code | Playwright crawl engine, viewport sampling, page spidering |
| `backend/scripts/dom-collector.ts` | Code | DOM tree walker, element selection, computed-style readout |
| `backend/scripts/css-analyzer.ts` | Code | Computed CSS parsing, value extraction, token assignment |
| `manual-testing-playbook/extract/live-extraction.md` | Playbook | Live extraction end-to-end scenario. Confirms extract.ts produces a valid, non-empty tokens.json |
| `manual-testing-playbook/escalation/anti-bot-escalation.md` | Playbook | Anti-bot crawl escalation scenario. Confirms blocked crawls never fabricate tokens |

### Related

- [Extraction workflow](../extraction-workflow.md): the three-phase operational guide.
- [Troubleshooting](../troubleshooting.md): failure modes and fixes.
- [Cluster and classify](#cluster-and-classify): the clustering and stability-classification phase that consumes extract output.

---

## Cluster and classify

Use this to turn the raw color data from `tokens.json` into a stability-gated token set that is ready for DESIGN.md. It is the gating stage between raw extraction and publication.

### How it works

#### OKLCH color clustering

- `cluster.ts` reads the extracted color tokens and converts each hex value to OKLCH coordinates (lightness, chroma, hue).
- Colors within a defined perceptual-distance threshold are grouped into a shared role.
- The algorithm avoids splitting visually identical colors across roles and keeps the role count manageable for DESIGN.md authoring.
- Roles follow the taxonomy in `references/color-role-taxonomy.md`: brand colors, semantic role colors (success, error, warning, info), surface colors, border colors, text ladder colors and interactive-state colors.

#### Stability classification (L1-L4)

- After clustering, each token receives a stability class. The heuristic is deterministic and defined in `types.ts`.
- The class governs whether and where the token appears in the final document. Colors without a classification cannot reach DESIGN.md.
- **L1 (Permanent)**: colors that appear at high frequency with low variance across pages and viewports. Logo colors, brand-defining typefaces, core border radii. These represent brand identity that rarely changes.
- **L2 (System)**: semantic colors, spacing scale values, shadow tokens, typography hierarchy values. These represent the stable design system.
- **L3 (Campaign)**: hero-section gradient endpoints, seasonal accent colors, launch-specific background treatments. These are temporary and tagged with the extraction date.
- **L4 (Content)**: colors derived from images, hero photographs, product thumbnails or single-use text treatments. These are one-off values that do not represent a design rule.

#### Coverage-election pre-gate

- Before boundary disambiguation, a coverage gate caps low-reach colors.
- A color appearing on under 30% of the crawled pages is treated as a one-off rather than a site-wide system color.
- Even when its frequency would otherwise elect it to L1 (permanent) or L2 (system), it is capped at L3 (campaign).
- This stops a single-page or hero-only color from being promoted into the main sections on frequency alone.

#### Boundary disambiguation

- When a token straddles the L2/L3 or L3/L4 boundary, the classifier assigns the higher (more restrictive) class.
- An L2/L3 boundary token becomes L3. An L3/L4 boundary token becomes L4 and is excluded. Tokens on the L1/L2 boundary become L2.
- This conservative rule prevents campaign colors from leaking into main sections and content colors from appearing at all.

#### DESIGN.md gating

- L1 and L2 tokens populate the main token sections.
- L3 tokens appear in the `Current Campaign Colors` sub-table with a "Subject to change" annotation.
- L4 tokens are excluded entirely from DESIGN.md.

#### Incremental extraction

- `mergeTokenSets` (exported from `cluster.ts`) supports incremental extraction.
- When `extract.ts` runs with `--merge-with <prior-tokens.json>`, the prior token set is merged with the fresh run, deduplicated and re-clustered.
- A re-crawl refines rather than replaces the existing tokens.

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/cluster.ts` | Code | OKLCH color space clustering engine, role assignment, stability heuristic |
| `backend/scripts/types.ts` | Code | Token type definitions, L1-L4 classification enum, interface contracts |
| `backend/tests/cluster.test.ts` | Test | Color parsing, px-value extraction and cluster classification unit tests |

### Related

- [Color role taxonomy](../color-role-taxonomy.md): color role naming conventions and hierarchy.
- [Extract](#extract): the extraction phase that produces tokens consumed by the cluster.
- [Write DESIGN.md](features--write-and-validate.md#write-designmd): the write phase that applies stability gating.
