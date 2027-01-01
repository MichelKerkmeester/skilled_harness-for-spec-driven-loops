---
title: "md-generator: Write and validate"
description: "Feature catalog for writing DESIGN.md and validating it."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "write DESIGN.md"
  - "cardinal fidelity rule"
  - "verbatim value contract"
  - "6-digit lowercase hex"
  - "v3 Style Reference design system handoff"
  - "validate DESIGN.md"
  - "hex accuracy check"
  - "v3 section completeness"
  - "quick start fidelity"
  - "npx ts-node scripts/validate.ts"
  - "design md fidelity check"
---

# md-generator: Write and validate

[All features](feature-catalog.md) · [Write DESIGN.md](#write-designmd) · [Validate](#validate) · [Report and preview](#report-and-preview) · [Md-Generator Procedure Card Inventory](#md-generator-procedure-card-inventory)

---

## Write DESIGN.md

Use this phase to write the v3 Style Reference `DESIGN.md` from a measured `tokens.json`. The output is a hallucination-proof, ship-ready handoff for AI agents: named colour tokens, a semantic type scale, named components, Surfaces, Elevation, an Agent Prompt Guide, Similar Brands and a copy-paste Quick Start (CSS + Tailwind). It is Phase 2, the highest-risk phase, because an agent reading the tokens must transcribe every value without estimating, rounding, normalizing or inventing.

### How it works

- The v3 Style Reference replaces the old v2 17-section extraction report.

#### Cardinal fidelity rule

- The cardinal fidelity rule is the single non-negotiable contract of the skill.
- Every hex code, pixel value, font weight, box shadow, border radius and spacing value in `DESIGN.md` must be copied verbatim from `tokens.json`. No estimation, no rounding, no invention, no close-enough substitution.
- This rule makes `DESIGN.md` a trustworthy reference: every claim is traceable to a measured browser value.

#### Authoring boundary

- Every value has a legible origin: measured (present in `tokens.json`), brief-provided (supplied by the user, not the page), inferred (a grounded characterization of a measured value) or absent (never captured).
- Only measured values enter the token tables, and they enter unlabeled, so an unlabeled value is a promise it was measured.
- Brief-provided values stay in prose as a stated intent and never sit in a value table.
- Inferred claims carry `[INFERRED]` and cite the measured token they rest on.
- The boundary adds no capability and relaxes the contract by not one digit.
- The full line lives in `references/authoring-boundary.md`, and `assets/source-of-truth-router-card.md` is the fill-in card that sorts each value before writing.

#### Doc-as-view value rendering

- The value-bearing sections are rendered deterministically, not authored by the AI, to remove the AI from the highest-risk value surface.
- `backend/scripts/formatters-v3.ts` renders `Tokens — Colors`, `Tokens — Spacing & Shapes`, `Surfaces` and `Quick Start` straight from tokens: every hex, px, weight, radius and `--page-max-width` value verbatim, L4 excluded, zero AI on the value surface.
- A deterministic hue+lightness colour namer assigns each colour an evocative-but-grounded Name and a matching `--color-<slug>` token, so the Name, the token slug and the Quick Start stay mutually consistent without an AI naming pass.
- `backend/scripts/build-write-prompt.ts` pre-renders those sections plus a FACTS block of locked values (type scale, shadow/gradient/motion/icon/focus counts) and emits a complete v3 WRITE prompt with the hard rules inline.
- The WRITE phase runs it first, pastes the pre-rendered tables unchanged and writes prose only for the remaining sections. Every value it states comes from a pre-rendered section or the FACTS block.
- The AI composes only the prose sections (intro, per-font Typography prose, Components, Do's and Don'ts, Elevation, Imagery, Layout, Agent Prompt Guide, Similar Brands) and never emits a value.

#### Hex format requirements

- All hex codes must use 6-digit lowercase format. `#1a1a2e` is correct.
- `#1A1A2E` (uppercase), `#1a1a2` (3-digit), `#333` (3-digit shortcut), `rgb(26, 26, 46)` and `hsl(240, 24%, 14%)` are all violations.
- The validator enforces this in Phase 3.

#### Stability gating

- L1 (permanent, brand-level) and L2 (system, component-level) colours populate the main `Tokens — Colors` table.
- L3 (campaign, temporary) colours appear only in the `Current Campaign Colors (Subject to change)` sub-table.
- L4 (content, image-derived, one-off) tokens are excluded entirely and excluded from the Quick Start.
- Stability classes come from the cluster phase output in `tokens.json`.

#### Elevation

- The Elevation section renders either a per-component shadow list or, when there are 0 shadow tokens, a prose line stating the system is FLAT and HOW depth is achieved instead (border contrast, tonal difference, whitespace).
- This is the honest replacement for the old "gradient-as-depth" failure. Never assert gradients are a depth system the tokens do not contain.

#### Dark-mode gate

- A dark-mode treatment appears only when `tokens.json` contains a detected dark-mode palette with populated `tokens.darkMode.variableDiff` entries. The FACTS block reports whether dark mode was detected.

#### Accessibility and focus provenance

- Accessibility signals are drawn from `tokens.json` a11y data and surface in the Agent Prompt Guide and Do's and Don'ts where relevant.
- The focus-indicator claim is provenance-checked: `focusIndicator.captured` and `focusIndicator.consistent` must be true before the document may call focus "consistent".

#### Voice

- The v3 voice is named, confident and restrained: assign evocative colour names and roles, characterize components by function (Primary CTA, Ghost Link, Card, Badge, never "Variant-N") and infer Similar Brands as grounded inference.
- There are no frequency dumps, no "div" or "Variant-N" placeholders and no extractor-internal var names.
- Anti-pattern AP-29 (Interpretive Fabrication) governs this contract.

#### Header

- The file opens with `# <Brand> — Style Reference`, an evocative one-line `> tagline` and a `**Theme:**` line (light | dark | mixed).
- An unlabeled 4–6 sentence intro paragraph follows, per `references/design-md-format.md`.

#### Write-phase prompt

- The writer loads the v3 section specification from `references/design-md-format.md` and the voice/tone rules from `references/writing-style-guide.md` before composing.
- The prompt template in `assets/design-md-prompt-template.md` provides a ready-to-fill composition prompt for the prose sections, and the cardinal rules card `assets/cardinal-rules-card.md` front-loads the fidelity contract.
- The hard rules are inline in the emitted prompt: paste the pre-rendered sections unchanged, source every other value from the FACTS block, named/confident/restrained voice, no false systems.
- Load the format spec (`design-md-format.md`) and writing style guide alongside, paste the pre-rendered tables unchanged and hand to the writing agent.

#### Pre-validate self-check

- The cardinal rules card (`assets/cardinal-rules-card.md`) is a one-page checklist for a quick pre-validate self-check against the draft `DESIGN.md`.
- Every box must be checkable with evidence in `tokens.json`. Run this before `validate.ts`.

### Limits

- A value that is not in `tokens.json` does not appear in the document.
- Absent values are stamped or omitted rather than backfilled, and conditional sections with no backing data are stamped ABSENT rather than invented.
- Authoring a Style Reference from a brief alone with no live site is forward-authoring, which is out of scope for this mode.
- Never derive, infer or fabricate a dark palette from the light tokens.
- If the extractor captured no focus data, do not assert focus consistency.
- Never assert a system the data contradicts: no "gradient-as-depth" when there are 0 shadow tokens, no "focus is consistent" when it was not captured.

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/build-write-prompt.ts` | Code | Pre-renders the v3 value sections, assembles the FACTS block of locked values and emits the prose-only WRITE prompt. The WRITE phase runs it first |
| `backend/scripts/formatters-v3.ts` | Code | Deterministic v3 emitters: hue+lightness colour namer plus `Tokens — Colors`, `Tokens — Spacing & Shapes`, `Surfaces` and `Quick Start`, every value verbatim from tokens with L4 excluded |
| `assets/design-md-prompt-template.md` | Document | Write-phase prompt template encoding the cardinal rules and the section contract |
| `assets/cardinal-rules-card.md` | Document | One-page fidelity checklist for the pre-validate self-check |
| `references/authoring-boundary.md` | Document | The four value origins, the source-of-truth labels and the forward-authoring out-of-scope rule that keep the cardinal rule legible |
| `assets/source-of-truth-router-card.md` | Document | Fill-in card that sorts each value into measured, brief-provided, inferred or absent before writing |
| `references/design-md-format.md` | Document | Authoritative v3 Style Reference section specification |
| `references/anti-patterns.md` | Document | Authoring anti-patterns including AP-29 Interpretive Fabrication |
| `../../manual-testing-playbook/fidelity/verbatim-value-fidelity.md` | Playbook | Scenario that confirms every value is copied verbatim from `tokens.json` with no estimation, 6-digit lowercase hex, L4 excluded and L3 under the Subject-to-change sub-table |
| `backend/tests/formatters-v3.test.ts` | Test | Unit tests for the v3 emitters: colour namer, `Tokens — Colors`, `Tokens — Spacing & Shapes`, `Surfaces` and `Quick Start` rendering |
| `backend/tests/build-write-prompt.test.ts` | Test | Unit tests for the v3 pre-render, the FACTS block and the prose-only prompt |

### Related

- [Writing style guide](../writing-style-guide.md) - voice, tone, tense and section-composition rules
- [Authoring anti-patterns](../anti-patterns.md) - common DESIGN.md authoring mistakes
- [Cluster and classify](features--extraction.md#cluster-and-classify) - the stability classes that gate token inclusion
- [Validate](#validate) - the hex-and-section validator that confirms fidelity

---

## Validate

Use the validator to confirm a `DESIGN.md` is faithful to its source `tokens.json` before any completion claim. Validation always runs after the write phase and can also run standalone on an existing `DESIGN.md` and `tokens.json` pair. An unvalidated `DESIGN.md` is a draft.

**Example:**

```bash
npx ts-node scripts/validate.ts <DESIGN.md> <--output>/tokens.json
```

### How it works

#### Invocation

- The first argument is the `DESIGN.md` path. The second is the `tokens.json` path.
- The validator reads both, parses `DESIGN.md` to extract all hex values and cross-references each against the token source.

#### Schema detection and section coverage

- The validator is v3-schema-aware. It detects the v3 Style Reference by the `## Tokens — Colors` heading or a `— Style Reference` header and checks the v3 required-section set, while still recognizing the legacy v1/v2 schemas for older docs.
- The v3 required sections are `Tokens — Colors`, `Tokens — Typography`, `Tokens — Spacing & Shapes`, Components, Do's and Don'ts, Surfaces, Elevation, Layout, Agent Prompt Guide, Similar Brands and Quick Start. Older v1/v2 docs are matched against their legacy section lists.
- The semantic section-coverage check additionally flags a high-risk section that is present while its backing tokens are empty and the section was not stamped ABSENT. That combination is the signature of fabricated content.
- A section with no backing data should be stamped ABSENT (or, for Elevation, rendered FLAT), not filled.

#### Hex-accuracy check

- The validator extracts every hex code from `DESIGN.md` (hex strings matching `#[0-9a-fA-F]{3,6}`) and checks each against two token sources.
- `tokens.colorTokens[].hex`: all color tokens emitted by the extractor.
- `tokens.cssVariables[].value`: all CSS custom property values.
- Any hex in `DESIGN.md` that cannot be traced to one of these two sources is reported as a phantom color and must be removed or sourced before the document passes validation.

#### Quick-Start fidelity check

- `checkQuickStartFidelity` enforces the ship-ready Quick Start block. Every hex inside `## Quick Start` must trace to `tokens.colorTokens`, and a phantom Quick Start hex is a failure.
- The `--page-max-width` value must match `tokens.spacingSystem.maxContentWidth`.
- This is the precise backstop for the "100rem where tokens say 100%" value-fabrication class. A Quick Start that disagrees with the tokens is caught here rather than slipping through as ship-ready CSS.

#### Format-consistency check

- Uppercase hex (`#1A1A2E`) is flagged as a casing violation.
- 3-digit hex shortcuts (`#333`, `#fff`) are flagged as an expansion violation.
- `rgb()` and `hsl()` function notation is flagged as an invariant violation (hex-only rule).
- Phantom colors are flagged: hex values in `DESIGN.md` with no matching token source.

#### Prose-discipline check

- A WARNING-tier semantic check flags interpretive prose that the tokens cannot support.
- It catches "gradient-as-depth" and "replaces shadow elevation" claims, comparison-to-other-systems framing ("unlike most systems" and similar) and an unbacked "focus is consistent" assertion.
- The focus assertion is flagged when `tokens.json` shows `focusIndicator.captured === false` or `consistent === false`.

#### Score and verdict

- The validator produces a dual score with per-finding messages and a pass/fail verdict. `valuesScore` covers hex, section, format and Quick-Start fidelity. `claimsScore` covers prose provenance (the prose-discipline and section-coverage findings).
- Zero hex mismatches, zero missing required sections and a faithful Quick Start are needed for a values pass.
- Any hard failure in the `target`, `schema` or `provenance` categories fails the verdict (`isValidationPass()`), so invented prose cannot hide behind clean hex fidelity. The scores inform the verdict but do not decide it.
- A `claimsScore` below 80 also prints an advisory line. Format violations are individually reported.
- The output guides targeted fixes in `DESIGN.md` before re-validation.

### Limits

- The validator does not correct problems automatically. Four conditions require escalation rather than automated correction.
- A hex mismatch where `tokens.json` itself contains an invalid-cased hex (e.g. `#1A1A2E` where the live CSS was `#1a1a2e`). Ask whether to correct `tokens.json` before re-validating.
- A missing section that the user intentionally removed. Offer to re-run extraction with different parameters.
- Manual edits to `DESIGN.md` that deviate from `tokens.json` break validation. Offer re-extraction.
- Validator errors that appear to be extractor bugs rather than write-phase errors.
- Prose-discipline findings are warnings, not hard failures. They drive down the `claimsScore`.

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/validate.ts` | Code | v3-schema-aware checker for hex accuracy, v3 section completeness, Quick-Start fidelity (`checkQuickStartFidelity`) and format consistency, plus the dual-score engine. `isValidationPass()` passes on zero hard failures |
| `../../manual-testing-playbook/validate/phantom-hex-detection.md` | Playbook | Scenario that confirms a faithful Style Reference passes and that a planted phantom hex, a Quick Start phantom hex and a mismatched Quick Start `--page-max-width` are flagged |
| `backend/tests/validate.test.ts` | Test | Unit tests for the validation engine covering hex accuracy, section completeness and format consistency |

### Related

- [Quality checklist](../quality-checklist.md) - the pre-validate self-check list
- [Write DESIGN.md](#write-designmd) - the write phase that produces the DESIGN.md under validation
- [Troubleshooting](../troubleshooting.md) - failure modes and escalation guidance

---

## Report and preview

Use these scripts to render visual artifacts from a validated `DESIGN.md` and `tokens.json` pair for human review, team handoff and stakeholder sign-off. Three scripts cover distinct review needs: a token-to-section HTML report for provenance auditing, a CSS visual preview that renders the design system as styled HTML and a fidelity proof that compares live extraction against the token set. All three take `tokens.json` as their first argument and write to an output directory.

**Example:**

```bash
npx ts-node scripts/report-gen.ts <--output>/tokens.json <output-dir> <DESIGN.md>
npx ts-node scripts/preview-gen.ts <--output>/tokens.json <output-dir>
npx ts-node scripts/proof.ts <url> <--output>/tokens.json
```

### How it works

#### HTML report (report-gen.ts)

- Produces an HTML file that maps every token to its `DESIGN.md` section.
- Token provenance: which section of `DESIGN.md` each token flows into.
- Occurrence counts: how many times each color, spacing value or shadow appears across the crawled pages.
- Section coverage: which `DESIGN.md` sections received tokens and which are empty.
- Stability-class distribution: L1 through L4 token counts with gating rationale.

#### Visual preview (preview-gen.ts)

- Renders the design system as styled HTML.
- Color swatches with hex labels and role names.
- Typography samples at each hierarchy level with actual font-family, size, weight, line-height and letter-spacing applied.
- Shadow examples rendered as layered boxes.
- Spacing scale visualized as proportional bars and border radius examples.
- The preview uses the exact values from `tokens.json`. Every rendered element reflects measured CSS, not approximations.

#### Fidelity proof (proof.ts)

- Takes the original extraction URL and the token set, then produces a proof artifact that compares the live page against the extracted values.
- This catches changes to the source site between extraction and review.
- The proof highlights any value that would now extract differently, giving reviewers confidence that the `DESIGN.md` still represents the live site.

#### Output files

- The HTML report is a single HTML file with embedded CSS, designed for browser viewing without a local server.
- The HTML report and visual preview are standalone browser-viewable files. The proof artifact is a structured comparison document.

### Limits

- All three scripts resolve their output directory through the shared output-policy module, which requires it to live inside a spec folder or an approved sandbox.
- The scripts do not silently overwrite existing artifacts. If `report.html`, `preview.html`, `proof.html` or `proof-data.json` already exists at the target path, the script refuses and exits with an error.
- Pass `--force` to accept the overwrite explicitly (e.g. `npx ts-node scripts/report-gen.ts <tokens.json> <output-dir> --force`).

### Source

| File | Type | Role |
|---|---|---|
| `backend/scripts/report-gen.ts` | Code | Token-to-section HTML report generator |
| `backend/scripts/preview-gen.ts` | Code | Visual CSS preview renderer |
| `backend/scripts/proof.ts` | Code | Fidelity proof artifact generator |
| `../../manual-testing-playbook/report/report-generation.md` | Playbook | REPORT-001 scenario that runs report-gen, preview-gen and proof and confirms each emits its artifact |
| `backend/tests/report-preview-overwrite.test.ts` | Test | Overwrite-guard behavior (refuses without `--force`, succeeds with it) and a CSS-value-injection integration check for both report-gen and preview-gen |
| `backend/tests/render-safety.test.ts` | Test | Unit coverage for the CSS-value sanitizers (`safeColor`/`safeLength`/`safeShadow`/etc.) both scripts route source-derived style values through |

### Related

- [Validate](#validate) - the validation phase that precedes report generation
- [Extraction workflow](../extraction-workflow.md) - the full pipeline including report as Phase 4

---

## Md-Generator Procedure Card Inventory

This feature lists the one private procedure card that `design-md-generator` selects after the public mode is chosen: `design-system-extraction.md`. It is the only card in the `sk-design` family attached to a mutating mode, because `design-md-generator` is the sole design mode with an existing extraction pipeline.

### How it works

- The card is selected when the user asks to extract tokens, capture CSS, generate `DESIGN.md` or ground future work in a live site, source design system, screenshot or brand reference.
- It adapts measured source design data into a faithful Style Reference workflow.
- It produces a measured extraction plan or generated reference containing colors, typography, spacing, radii, shadows, additional tokens, source list, gaps and inconsistencies.
- Every reported value traces to source evidence or is explicitly labeled absent.

### Limits

- The card grants no additional permission beyond the mode's existing extraction pipeline.
- When no measurable source exists and the user wants values decided from a brief instead, the card routes to `sk-code-frontend` through the `sk-code` hub.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-md-generator/procedures/design-system-extraction.md` | Document | The design-system-extraction card: purpose, tool boundary, procedure and conflict rule |
| `.skilled/skills/sk-design/sk-design-md-generator/manual-testing-playbook/manual-testing-playbook.md` | Playbook | Playbook index for the md-generator scenarios that exercise the live mode |
| `.skilled/skills/sk-design/sk-design-md-generator/manual-testing-playbook/procedure-card-contract/card-selection-proof.md` | Playbook | PROCCARD-001 scenario that confirms the mode selects the design-system-extraction card for measured extraction requests and keeps the backend boundary md-generator-only |

### Related

- [Extract](features--extraction.md#extract) - the extraction pipeline the card's tool boundary is scoped to
- [Validate](#validate) - the validation gate the card's output must still pass
