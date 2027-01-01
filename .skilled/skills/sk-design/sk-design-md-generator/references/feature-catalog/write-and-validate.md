---
title: "md-generator: WRITE AND VALIDATE"
description: "Feature catalog for WRITE DESIGN.MD and VALIDATE."
version: 1.0.3.0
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

# md-generator: WRITE AND VALIDATE

**WRITE DESIGN.MD**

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

See [Write DESIGN.md](#write-designmd) for the cardinal fidelity rule, the v3 Style Reference contract, the doc-as-view v3 emitters, and the write-phase prompt template.

**VALIDATE**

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

See [Validate](#validate) for the validation rules, the score model, and the escalation triggers.

## Write DESIGN.md

**Write DESIGN.md (Phase 2)**

Compose the v3 Style Reference DESIGN.md from tokens.json, pasting deterministic value sections (formatters-v3.ts) and writing prose only, under the cardinal fidelity rule.

Produces the v3 **Style Reference** `DESIGN.md` that AI agents consume as a hallucination-proof, ship-ready design-system handoff — named colour tokens, a semantic type scale, named components, Surfaces, Elevation, an Agent Prompt Guide, Similar Brands, and a copy-paste Quick Start (CSS + Tailwind). This is the highest-risk phase: an agent reading `tokens.json` must transcribe every value without estimating, rounding, normalizing, or inventing. The cardinal fidelity rule is the single non-negotiable contract of the skill. The writer loads the v3 section specification from `references/design-md-format.md` and the voice/tone rules from `references/writing-style-guide.md` before composing. The write-phase prompt template (`assets/design-md-prompt-template.md`) and the cardinal rules card (`assets/cardinal-rules-card.md`) front-load the fidelity contract.

To remove the AI from the highest-risk value surface, the phase runs `backend/scripts/build-write-prompt.ts` first: it pre-renders the deterministic value sections (Tokens — Colors, Tokens — Spacing & Shapes, Surfaces, Quick Start) directly from tokens via `backend/scripts/formatters-v3.ts` and assembles a FACTS block of locked values (type scale, shadow/gradient/motion/icon/focus counts) for the prose sections. The WRITE phase runs it first, pastes those pre-rendered tables unchanged, and writes prose only for the remaining sections — every value sourced from a pre-rendered section or the FACTS block.

### How It Works

#### Cardinal fidelity rule

Every hex code, pixel value, font weight, box shadow, border radius, and spacing value in `DESIGN.md` must be copied verbatim from `tokens.json`. No estimation, no rounding, no invention, no close-enough substitution. If a value is not in `tokens.json`, it does not appear in the document. This rule is what makes `DESIGN.md` a trustworthy reference: every claim is traceable to a measured browser value.

#### Authoring boundary

The cardinal rule stays enforceable by inspection because every value has a legible origin. A value is measured (present in `tokens.json`), brief-provided (supplied by the user, not the page), inferred (a grounded characterization of a measured value) or absent (never captured). Only measured values enter the token tables and they enter unlabeled, so an unlabeled value is a promise it was measured. Brief-provided values stay in prose as a stated intent and never sit in a value table. Inferred claims carry `[INFERRED]` and cite the measured token they rest on. Absent values are stamped or omitted rather than backfilled. The boundary adds no capability and relaxes the contract by not one digit. Authoring a Style Reference from a brief alone with no live site is forward-authoring, which is out of scope for this mode. The full line lives in `references/authoring-boundary.md` and `assets/source-of-truth-router-card.md` is the fill-in card that sorts each value before writing.

#### Doc-as-view value rendering

The value-bearing sections are rendered deterministically, not authored by the AI. `backend/scripts/formatters-v3.ts` renders Tokens — Colors, Tokens — Spacing & Shapes, Surfaces, and Quick Start straight from tokens — every hex, px, weight, radius, and `--page-max-width` value verbatim, L4 excluded, zero AI on the value surface. A deterministic hue+lightness colour namer assigns each colour an evocative-but-grounded Name and a matching `--color-<slug>` token, so the Name, the token slug, and the Quick Start stay mutually consistent without an AI naming pass. `backend/scripts/build-write-prompt.ts` pre-renders those sections plus a FACTS block of locked values; the WRITE phase runs it first and pastes the pre-rendered tables unchanged. The AI composes only the prose sections (intro, per-font Typography prose, Components, Do's and Don'ts, Elevation, Imagery, Layout, Agent Prompt Guide, Similar Brands), and never emits a value — every value it states comes from a pre-rendered section or the FACTS block.

#### Hex format requirements

All hex codes must use 6-digit lowercase format. `#1a1a2e` is correct. `#1A1A2E` (uppercase), `#1a1a2` (3-digit), `#333` (3-digit shortcut), `rgb(26, 26, 46)`, and `hsl(240, 24%, 14%)` are all violations. The validator enforces this in Phase 3.

#### Stability gating

L1 (permanent, brand-level) and L2 (system, component-level) colours populate the main Tokens — Colors table. L3 (campaign, temporary) colours appear only in the `Current Campaign Colors (Subject to change)` sub-table. L4 (content, image-derived, one-off) tokens are excluded entirely (and excluded from the Quick Start). Stability classes come from the cluster phase output in `tokens.json`.

#### Elevation — flat when no shadows

The Elevation section renders either a per-component shadow list or, when there are 0 shadow tokens, a prose line stating the system is FLAT and HOW depth is achieved instead (border contrast, tonal difference, whitespace). This is the honest replacement for the old "gradient-as-depth" failure — never assert gradients are a depth system the tokens do not contain.

#### Dark-mode gate

A dark-mode treatment appears only when `tokens.json` contains a detected dark-mode palette with populated `tokens.darkMode.variableDiff` entries (the FACTS block reports whether dark mode was detected). Never derive, infer, or fabricate a dark palette from the light tokens.

#### Accessibility and focus provenance

Accessibility signals are drawn from `tokens.json` a11y data and surface in the Agent Prompt Guide and Do's and Don'ts where relevant. The focus-indicator claim is provenance-checked: `focusIndicator.captured` and `focusIndicator.consistent` must be true before the document may call focus "consistent." If the extractor captured no focus data, do not assert focus consistency.

#### Confident, restrained, no false systems

The v3 voice is named, confident, and restrained: assign evocative colour names and roles, characterize components by function (Primary CTA, Ghost Link, Card, Badge — never "Variant-N"), and infer Similar Brands as grounded inference. But never assert a system the data contradicts — no "gradient-as-depth" when there are 0 shadow tokens, no "focus is consistent" when it was not captured. No frequency dumps, no "div"/"Variant-N" placeholders, and no extractor-internal var names. Conditional sections with no backing data are stamped ABSENT rather than invented. Anti-pattern AP-29 (Interpretive Fabrication) governs this contract.

#### Header

The file opens with `# <Brand> — Style Reference`, an evocative one-line `> tagline`, and a `**Theme:**` line (light | dark | mixed), followed by an unlabeled 4–6 sentence intro paragraph, per `references/design-md-format.md`.

#### Write-phase prompt

The WRITE phase runs `backend/scripts/build-write-prompt.ts` first; it pre-renders the deterministic value sections (Tokens — Colors, Spacing & Shapes, Surfaces, Quick Start) via `formatters-v3.ts`, assembles a FACTS block of locked values, and emits a complete v3 WRITE prompt with the hard rules inline (paste the pre-rendered sections unchanged, source every other value from the FACTS block, named/confident/restrained voice, no false systems). The prompt template in `assets/design-md-prompt-template.md` then provides a ready-to-fill composition prompt for the prose sections. Load the format spec (`design-md-format.md`) and writing style guide alongside, paste the pre-rendered tables unchanged, and hand to the writing agent.

#### Pre-validate self-check

The cardinal rules card (`assets/cardinal-rules-card.md`) is a one-page checklist for a quick pre-validate self-check against the draft DESIGN.md. Every box must be checkable with evidence in `tokens.json`. Run this before `validate.ts`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/build-write-prompt.ts` | Script | Pre-renders the v3 value sections, assembles the FACTS block, and emits the prose-only WRITE prompt; run first by the WRITE phase |
| `backend/scripts/formatters-v3.ts` | Script | Deterministic v3 emitters: hue+lightness colour namer, Tokens — Colors, Tokens — Spacing & Shapes, Surfaces, and Quick Start (every value verbatim from tokens, L4 excluded) |
| `assets/design-md-prompt-template.md` | Script | Write-phase prompt encoding the cardinal rules and the section contract |
| `assets/cardinal-rules-card.md` | Script | One-page fidelity checklist for pre-validate self-check |
| `references/authoring-boundary.md` | Shared | The four value origins, the source-of-truth labels and the forward-authoring out-of-scope rule that keep the cardinal rule legible |
| `assets/source-of-truth-router-card.md` | Script | Fill-in card that sorts each value into measured, brief-provided, inferred or absent before writing |
| `references/design-md-format.md` | Shared | Authoritative v3 Style Reference section specification |
| `references/anti-patterns.md` | Shared | Authoring anti-patterns including AP-29 Interpretive Fabrication |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../../manual-testing-playbook/fidelity/verbatim-value-fidelity.md` | Manual playbook | Cardinal verbatim-value rule enforcement — confirms every value is copied verbatim with no estimation |
| `backend/tests/formatters-v3.test.ts` | Automated test | v3 emitter unit tests: colour namer, Tokens — Colors, Spacing & Shapes, Surfaces, and Quick Start rendering |
| `backend/tests/build-write-prompt.test.ts` | Automated test | v3 pre-render and FACTS-block / prose-only prompt unit tests |

### Related

- [references/writing-style-guide.md](../writing-style-guide.md) — voice, tone, tense, and section-composition rules
- [references/anti-patterns.md](../anti-patterns.md) — common DESIGN.md authoring mistakes
- [Cluster and classify](feature-catalog.md#cluster-and-classify-1) — the stability classes that gate token inclusion
- [Validate](#validate) — the hex-and-section validator that confirms fidelity

## Validate

**Validate (validate.ts)**

Check hex accuracy against tokens.json, confirm v3 Style Reference section completeness, verify Quick-Start fidelity, detect hex-format violations, and flag phantom colors.

Confirms that a DESIGN.md is faithful to its source `tokens.json` before any completion claim. The validator is v3-schema-aware: it detects the v3 Style Reference (by the `## Tokens — Colors` heading or a `— Style Reference` header) and checks the v3 required-section set, while still recognizing the legacy v1/v2 schemas for older docs. It runs value-fidelity checks — hex accuracy (every hex in DESIGN.md traces to a token), section coverage (required v3 sections present), Quick-Start fidelity (every Quick Start hex traces to a token, `--page-max-width` matches `tokens.json`), and format consistency (hex casing, phantom colors) — alongside semantic prose checks that catch invented narrative. It reports a dual score: a `valuesScore` for hex/section/format fidelity and a `claimsScore` for prose provenance, and the verdict (`isValidationPass()`) passes only with zero hard failures in the `target`, `schema` and `provenance` categories, so the scores inform it but do not decide it. An unvalidated DESIGN.md is a draft. Validation is always run after the write phase and can also run standalone on an existing DESIGN.md + tokens.json pair.

### How It Works

#### Invocation

```bash
npx ts-node scripts/validate.ts <DESIGN.md> <--output>/tokens.json
```

The first argument is the DESIGN.md path. The second is the tokens.json path. The validator reads both, parses DESIGN.md to extract all hex values, and cross-references each against the token source.

#### Hex-accuracy check

The validator extracts every hex code from DESIGN.md (hex strings matching `#[0-9a-fA-F]{3,6}`) and checks each against two token sources:

- `tokens.colorTokens[].hex` -- all color tokens emitted by the extractor.
- `tokens.cssVariables[].value` -- all CSS custom property values.

Any hex in DESIGN.md that cannot be traced to one of these two sources is reported as a phantom color and must be removed or sourced before the document passes validation.

#### Section-coverage check

The validator detects the schema version (v3 carries the `## Tokens — Colors` heading or a `— Style Reference` header) and checks the matching required-section set. The v3 required sections are: Tokens — Colors, Tokens — Typography, Tokens — Spacing & Shapes, Components, Do's and Don'ts, Surfaces, Elevation, Layout, Agent Prompt Guide, Similar Brands, and Quick Start. Older v1/v2 docs are matched against their legacy section lists. The semantic section-coverage check additionally flags a high-risk section that is present while its backing tokens are empty and the section was not stamped ABSENT — that combination is the signature of fabricated content. A section with no backing data should be stamped ABSENT (or, for Elevation, rendered FLAT), not filled.

#### Quick-Start fidelity check

`checkQuickStartFidelity` enforces the ship-ready Quick Start block: every hex inside `## Quick Start` must trace to `tokens.colorTokens` — a phantom Quick Start hex is a failure — and the `--page-max-width` value must match `tokens.spacingSystem.maxContentWidth`. This is the precise backstop for the "100rem where tokens say 100%" value-fabrication class: a Quick Start that disagrees with the tokens is caught here rather than slipping through as ship-ready CSS.

#### Format-consistency check

The validator flags:

- Uppercase hex (`#1A1A2E`) as a casing violation.
- 3-digit hex shortcuts (`#333`, `#fff`) as an expansion violation.
- `rgb()` and `hsl()` function notation as an invariant violation (hex-only rule).
- Phantom colors: hex values in DESIGN.md with no matching token source.

#### Prose-discipline check

A WARNING-tier semantic check flags interpretive prose that the tokens cannot support. It catches "gradient-as-depth" / "replaces shadow elevation" claims, comparison-to-other-systems framing ("unlike most systems" and similar), and an unbacked "focus is consistent" assertion (flagged when `tokens.json` shows `focusIndicator.captured === false` or `consistent === false`). These are warnings, not hard failures, but they drive down the `claimsScore`.

#### Score and verdict

The validator produces a dual score with per-finding messages and a pass/fail verdict: `valuesScore` covers hex, section, format, and Quick-Start fidelity; `claimsScore` covers prose provenance (the prose-discipline and section-coverage findings). Zero hex mismatches, zero missing required sections, and a faithful Quick Start are needed for a values pass; any hard failure in the `target`, `schema` or `provenance` categories fails the verdict (`isValidationPass()`), so invented prose cannot hide behind clean hex fidelity — a `claimsScore` below 80 also prints an advisory line. Format violations are individually reported. The output guides targeted fixes in DESIGN.md before re-validation.

#### Escalation triggers

Four conditions require escalation rather than automated correction:

- A hex mismatch where `tokens.json` itself contains an invalid-cased hex (e.g., `#1A1A2E` where the live CSS was `#1a1a2e`). Ask whether to correct `tokens.json` before re-validating.
- A missing section that the user intentionally removed. Offer to re-run extraction with different parameters.
- Manual edits to DESIGN.md that deviate from `tokens.json`. These break validation. Offer re-extraction.
- The validator reports errors that appear to be extractor bugs rather than write-phase errors.

### Implementation

| File | Layer | Role |
|---|---|---|
| `backend/scripts/validate.ts` | Script | v3-schema-aware hex-accuracy checker, v3 section-completeness checker, Quick-Start fidelity checker (`checkQuickStartFidelity`), format-consistency checker, dual-score engine (`isValidationPass` passes on zero hard failures) |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `../../manual-testing-playbook/validate/phantom-hex-detection.md` | Manual playbook | Validator pass/fail scenario — confirms faithful DESIGN.md passes and phantom hexes are flagged |
| `backend/tests/validate.test.ts` | Automated test | Validation engine unit tests covering hex accuracy, section completeness, and format consistency |

### Related

- [references/quality-checklist.md](../quality-checklist.md) — pre-validate self-check list
- [Write DESIGN.md](#write-designmd) — the write phase that produces the DESIGN.md under validation
- [references/troubleshooting.md](../troubleshooting.md) — failure modes and escalation guidance
