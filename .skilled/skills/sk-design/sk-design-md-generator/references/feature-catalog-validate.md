---
title: "md-generator: VALIDATE"
description: "Feature catalog for the VALIDATE category of the sk-design-md-generator skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "validate DESIGN.md"
  - "hex accuracy check"
  - "v3 section completeness"
  - "quick start fidelity"
  - "npx ts-node scripts/validate.ts"
  - "design md fidelity check"
---

# md-generator: VALIDATE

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
| `../manual-testing-playbook/validate/phantom-hex-detection.md` | Manual playbook | Validator pass/fail scenario — confirms faithful DESIGN.md passes and phantom hexes are flagged |
| `backend/tests/validate.test.ts` | Automated test | Validation engine unit tests covering hex accuracy, section completeness, and format consistency |

### Related

- [references/quality-checklist.md](quality-checklist.md) — pre-validate self-check list
- [Write DESIGN.md](feature-catalog-write-design-md.md#write-designmd) — the write phase that produces the DESIGN.md under validation
- [references/troubleshooting.md](troubleshooting.md) — failure modes and escalation guidance
