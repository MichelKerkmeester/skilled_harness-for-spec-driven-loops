---
title: "md-generator: EXTRACTION"
description: "Feature catalog for FEATURE EXTRACTORS and INTERACTION CAPTURE."
version: 1.0.2.0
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

# md-generator: EXTRACTION

**FEATURE EXTRACTORS**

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

See [Feature extractors](#feature-extractors) for each detector's extraction method, the token-schema fields it populates, and the absence-reporting rule.

**INTERACTION CAPTURE**

#### Description

Captures hover, focus, active, and disabled component states when extraction runs with `--with-interaction`, producing the state data the v3 Components section uses to characterize hover/focus/active styling per named component.

#### Current Reality

- Runs by DEFAULT during extraction; `--fast-no-interaction` (or `--no-interaction`) opts out. `--with-interaction` remains accepted but is now the default.
- `captureInteractions()` drives a real page, triggering hover, focus, active, and disabled states and recording the resulting computed styles per component.
- The captured state data feeds the v3 Components section (hover/focus/active states per named component, only when actually captured) and the validator's focus-consistency provenance check.
- State tokens are classified L3 (interaction states are component-specific) and feed the accessibility focus-indicator data.
- A component with no distinct state styling records the absence rather than inventing a state.

#### Source Files

See [Interaction Capture](#interaction-capture) for the interaction-capture method, the state-matrix schema, and the `--with-interaction` flag contract.

## Feature extractors

**Feature extractors (six detectors)**

Per-feature detection run inline during extraction: accessibility, dark mode, CSS framework, icon system, motion tokens, and design boundary.

Six per-feature detectors that run inline during the extraction phase, each targeting a specific design-system dimension. They enrich the extraction output with structured metadata that the write and validate phases consume. Each detector writes into its own field of the output schema and reports findings even when none are found: a detector that captures no data records the absence rather than fabricating values. Five detectors write into `tokens.json` (`a11yTokens`, `darkMode`, `meta.framework`, `iconSystem`, `motionSystem`); the design-boundary detector writes into the sibling `extraction-report.json` (`designBoundary`) and feeds the L3/L4 stability classification. The detectors are the source of truth for the v3 Style Reference sections that depend on conditional data: dark mode, accessibility, icons, motion, and the framework markers in the file header.

### How It Works

#### Accessibility detector (a11y-extract.ts)

Samples text/background color pairs from heading, body, button, link, and input elements. Calculates WCAG 2.1 contrast ratios for each pair. Records observed focus-ring styles (`outline`, `box-shadow` focus indicators), touch-target dimensions (minimum button height, minimum link padding), and ARIA attribute patterns (`aria-label`, `aria-expanded`, `aria-disabled`, `aria-live`). A per-page async pass also fills page language (`langAttribute`), skip-link presence (`skipLinkDetected`), tab order (`tabOrder`), alt-text coverage (`altTextCoverage`), and reduced-motion support — fields that were previously null. The focus indicator carries an honest `captured` boolean: when no focus styles were captured it reports `captured: false` and `consistent: false` rather than fabricating a consistent result on empty data. Writes into `tokens.json` `a11yTokens` with contrast-ratio table, focus-indicator CSS (plus its `captured`/`consistent` flags), touch-target px measurements, the async page-level a11y fields, and ARIA-usage flags.

#### Dark-mode detector (dark-mode-detect.ts)

Probes three dark-mode triggers: `prefers-color-scheme: dark` media queries in stylesheets, `.dark` class on `<html>` or `<body>`, and `data-theme="dark"` attribute patterns. When dark mode is detected, captures the variable-value diffs between light and dark modes for every CSS custom property that changes. Records the detection method, trigger mechanism, and transition behavior. Writes into `tokens.json` `darkMode` with a `supported` boolean, variable-diff table, and detection-source notes. When no dark mode is detected, `supported` is `false` and the DESIGN.md dark-mode section is omitted.

#### Framework detector (framework-detect.ts)

Scans for CSS framework markers: Tailwind utility class prefixes (`bg-`, `text-`, `p-`, `m-`, `flex`, `grid`), Bootstrap component classes (`btn`, `card`, `navbar`, `container`), and custom CSS variable systems (variable count, prefix conventions). Identifies the dominant framework and writes into `tokens.json` `meta.framework`. The detection result appears in the DESIGN.md file header comment.

#### Icon detector (icon-detect.ts)

Inspects SVG elements and icon-font markup to identify the icon library. Matches library signatures: Heroicons v2 (24px viewBox with 1.5px stroke), Lucide (24px viewBox with specific path patterns), Font Awesome (class prefix `fa-`), custom SVG. Records stroke weight, grid size, and style (outlined, filled, duo-tone). Measures icon sizing distribution with frequency counts. Writes into `tokens.json` `iconSystem` (null when fewer than 3 SVGs are found).

#### Motion detector (motion-extract.ts)

Reads `transition` and `animation` computed properties from sampled interactive elements: buttons, links, cards, modals, dropdowns. Records duration values (ms), easing functions (cubic-bezier or keyword), and element-specific choreography (fade-in, translate, scale). Captures `prefers-reduced-motion` media query presence. Writes into `tokens.json` `motionSystem` with duration scale, easing-function list, enter/exit pattern descriptions, and reduced-motion support flag (null when no transitions or animations exist).

#### Design-boundary detector (design-boundary-detect.ts)

Distinguishes stable design-system tokens from content-level, image-derived, and one-off values. Analyzes token occurrence patterns across pages and viewports: tokens with high frequency and low variance across pages are classified as system-level; tokens appearing on a single page or tied to image content are flagged as content-level. Writes the `designBoundary` summary (`relationship`, `overallSimilarity`, `dimensionScores`) into the sibling `extraction-report.json` — not `tokens.json` — and feeds the L3/L4 stability classification in the cluster phase.

#### Absence reporting

Every detector that finds no data records a minimal "not detected" result in its output field (a null `iconSystem` / `motionSystem`, `darkMode.supported = false`, and so on). The DESIGN.md write phase reads these results and produces honest absence notes (e.g., "No icon system was detected in the extraction data") rather than omitting sections or inventing values.

### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/a11y-extract.ts` | Script | Contrast-ratio calculator, focus-indicator capture, touch-target measurement, ARIA detection |
| `backend/scripts/dark-mode-detect.ts` | Script | Media-query probe, class/attribute toggle detection, variable-diff recorder |
| `backend/scripts/framework-detect.ts` | Script | CSS framework class scanning, custom-variable analysis |
| `backend/scripts/icon-detect.ts` | Script | SVG inspection, library-signature matching, stroke-weight and grid-size capture |
| `backend/scripts/motion-extract.ts` | Script | Transition/animation reading, easing-function capture, choreography detection, reduced-motion check |
| `backend/scripts/design-boundary-detect.ts` | Script | System-vs-content token classification, cross-page frequency analysis |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../../manual-testing-playbook/dark-mode/dark-mode-gate.md` | Manual playbook | Dark-mode gate scenario — confirms section 2.5 appears only when a dark palette is detected and is never fabricated |
| (no automated test) | Automated test | Covered by the manual playbook scenario |

### Related

- [Extract](feature-catalog.md#extract-1) — the extraction phase where these detectors run inline
- [Cluster and classify](feature-catalog.md#cluster-and-classify-1) — the stability classification that consumes design-boundary output
- [Write DESIGN.md](features--write-and-validate.md#write-designmd) — the write phase that gates sections on detector output (dark mode, a11y, icons, motion)

## Interaction Capture

**Interaction Capture (interaction-capture.ts)**

Capture hover, focus, active, and disabled component states from a live page; detect loading, empty, and error states; produce interaction diffs that are folded into the tokens.json component variants the v3 writer turns into Components interaction states.

Records per-element interaction states that the extractor would otherwise miss in a static crawl. The module discovers interactive elements on the page, reads their default computed styles, then simulates hover, focus (click), focus-visible (Tab), active (mouse-down), and disabled states. It computes a style diff for every state and also detects loading, empty, and error states through class-name patterns, ARIA attributes, and text-content heuristics. The resulting `InteractionData` is matched to components during clustering and folded into the `tokens.json` component variants (as the per-variant `hoverChanges`, `focusVisibleChanges`, `focusChanges`, `activeChanges`, and `disabledStyle` fields) — it is not written as a standalone interaction block — and the v3 writer turns those variant fields into the hover/focus/active states described inside the named Components. Interaction capture runs by default: `extract.ts` sets `noInteraction = false`, so the capture runs unless you opt out with `--fast-no-interaction` or `--no-interaction`.

### How It Works

#### Flag control

Interaction capture is controlled by the interaction flags in `extract.ts`. The default is on: `noInteraction = false`, so capture runs unless you opt out. Pass `--no-interaction` or `--fast-no-interaction` to skip it. `--with-interaction` is still accepted but is now redundant — it requests the behavior that is already the default. `--fast` reduces crawl depth (`maxPages = 5`) but STILL captures interaction; `--fast-no-interaction` is the combined fast-crawl-and-skip-interaction mode (the old `--fast` behavior).

#### Element discovery

The module queries the page for all elements matching an interactive selector: `button`, `a`, `input`, `select`, `textarea`, and ARIA-role elements (`[role="button"]`, `[role="link"]`, `[role="tab"]`, `[role="menuitem"]`, `[role="checkbox"]`, `[role="radio"]`) plus any element with a positive `tabindex`. It deduplicates by CSS class prefix and limits discovery to 50 elements.

#### Per-element state capture

For each discovered element the module records the default computed style for ten CSS properties (`backgroundColor`, `color`, `borderColor`, `boxShadow`, `transform`, `opacity`, `outline`, `outlineOffset`, `textDecoration`, `cursor`), then simulates each state and computes a style diff:

1. **Hover**: moves the mouse to the element center and reads the style after 300ms.
2. **Focus-visible**: presses Tab up to 20 times to reach the element via keyboard navigation and reads the style.
3. **Focus**: clicks the element and reads the style after 100ms.
4. **Active**: presses the mouse button on the element and reads the style while held.
5. **Disabled**: reads the style of elements with `disabled` or `aria-disabled="true"`.

Each state is restored before the next begins. The module also reads the computed `transition` property and classifies every element by component type (button, link, input, tab, menuitem, toggle, interactive).

#### State detection

Three class/ARIA-based detectors run after per-element capture:

- **Loading states**: scans for class patterns (`loading`, `spinner`, `skeleton`, `shimmer`, `placeholder`), `[aria-busy="true"]`, and `[role="progressbar"]`.
- **Empty states**: scans for class patterns (`empty`, `no-data`, `no-results`, `zero-state`, `empty-state`) and text patterns (`"no results"`, `"nothing here"`, `"get started"`).
- **Error states**: scans for class patterns (`error`, `invalid`, `danger`, `alert`), `[aria-invalid="true"]`, and `[role="alert"]`.

#### Timeouts and resilience

The module is defensive. Per-element capture has a 2-second timeout; the full page has a 15-second timeout. Any individual state capture that fails is swallowed and the module continues to the next element. Loading, empty, and error detection failures are also non-fatal. Interrupted operations always attempt to restore the page to a clean state (blur active element, move mouse to 0,0).

#### Token output

In-memory, the `InteractionData` payload contains an array of `InteractionCapture` objects plus optional `loadingStates`, `emptyStates`, and `errorStates` arrays. The cluster phase keys these captures on `tag|classes`, matches them to component variants, and persists only the matched per-variant diffs into `tokens.json` (`hoverChanges` / `focusVisibleChanges` / `focusChanges` / `activeChanges` / `disabledStyle` on each `components[].variants[]`). There is no top-level interaction block in `tokens.json`; an unmatched capture is dropped. The v3 writer reads those variant fields when authoring the Components section.

#### Validation enforcement

In the v3 Style Reference there is no numbered §11 State Matrix — interaction states are characterized inside the named `## Components` section, which `validate.ts` requires via `checkSectionCompleteness`. Because capture runs by default, most extractions populate component variants with real interaction diffs. When capture is skipped (via `--fast-no-interaction` or `--no-interaction`), the variant interaction fields are null and the Components section simply omits interaction states rather than fabricating them. The validator's `checkSectionCoverage` flags a section-coverage violation when the prose asserts interaction states the backing variant data does not support.

### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/interaction-capture.ts` | Script | Interactive element discovery, per-element state simulation (hover/focus/focus-visible/active/disabled), style-diff computation, loading/empty/error state detection |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../../manual-testing-playbook/interaction/interaction-state-matrix.md` | Manual playbook | Interaction capture end-to-end scenario — confirms default-on capture folds interaction diffs into the tokens.json component variants the v3 writer turns into the Components interaction states |
| (no automated test) | Automated test | Covered by the manual playbook scenario |

### Related

- [Extract](feature-catalog.md#extract-1) -- the extraction orchestrator that runs interaction capture by default (opt out with --fast-no-interaction / --no-interaction)
- [Feature extractors](#feature-extractors) -- the six per-feature detectors that run alongside interaction capture during extraction
