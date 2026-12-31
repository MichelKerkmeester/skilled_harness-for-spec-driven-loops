---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 2.1.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Anchor integrity and nesting check"
  - "ANCHORS_VALID"
  - "nested anchor error"
  - "anchor opened inside"
  - "completion-verdict freshness validation"
  - "SPECKIT_COMPLETION_FRESHNESS"
  - "CONTINUITY_FRESHNESS validator"
  - "completion fingerprint freshness"
  - "completion verification workflow"
  - "check-completion.sh"
  - "tasks checklist completion gate"
  - "P0 P1 evidence markers"
  - "spec folder completion check"
  - "measured behavior block"
  - "MEASURED_BEHAVIOR"
  - "measured-behavior anchor"
  - "verbatim command output in spec"
  - "progressive validation"
  - "progressive-validate.sh"
  - "spec document validation"
  - "auto-fix validation pipeline"
  - "validate.sh wrapper"
  - "spec validation rule engine"
  - "validate.sh"
  - "run validation rules"
  - "rule scripts"
  - "recursive phase validation"
  - "strict validation add-ons"
  - "continuity-freshness"
  - "evidence-marker lint"
  - "bracket-depth audit"
---

# Spec Kit: TOOLING AND SCRIPTS

## Anchor integrity and nesting check

**Anchor integrity and nesting check (ANCHORS_VALID)**

Fails a spec document whose anchors nest, close before they open or close more times than they open, or, in a v2.3-or-later document, leave out an anchor its template requires, and ignores anchor markers quoted in inline code.

ANCHORS_VALID checks the anchor markers in each spec document whose template defines anchors. Retrieval chunks a document by its anchors, so a nested anchor makes retrieval return the wrong region. The rule therefore treats nesting as an error, next to the duplicate, unclosed and unopened findings that the same rule already reports.

The rule does not compare anchor order against the template. It checks that the markers form well-formed regions and, in a document stamped v2.3 or later, that every section its template requires is still there.

### How It Works

#### Integrity Findings

The rule ignores fenced code blocks. A document that carries no anchors, an anchor opened twice, an anchor that is never closed, a closer with no opener, or a closer that outnumbers its opener is an error. A phase parent keeps its lean document set exemption, and the research and review workflow documents are skipped as free-form.

#### Required Sections

A document whose `SPECKIT_TEMPLATE_SOURCE` stamp reads v2.3 or later must carry each anchor its rendered template requires. Each missing one is an error that names the anchor and the `## <heading>` to restore, so a packet with a whole section deleted no longer passes. Sections under an `L2:`, `L3:`, `L3+:` or `FIX ADDENDUM:` heading are optional, and `decision-record.md` requires none. A document stamped v2.2 or earlier, or unstamped, keeps the integrity-only check.

#### Nesting Findings

A nesting finding names the anchor and the anchor it sits inside, or the anchor that is still open when a closer arrives. The check reports an anchor opened inside another anchor, a closer that arrives before its opener, and a closer for an anchor that is not the innermost open anchor. The one allowed nesting is an `adr-NNN` anchor holding `adr-NNN-*` anchors, which is the per-decision layout of a decision record. Markers quoted inside inline code are ignored by the nesting check, so a documentation example is not read as structure.

#### Output

The rule reports the number of integrity issues in its summary and lists each finding beneath it. A spec document with any finding fails the rule, and `validate.sh --strict` then reports `RESULT: FAILED`. The nested questions layout is the common case, and the anchor repair in the healer moves that opener back above its heading.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Handler | Runs the ANCHORS_VALID rule, the integrity checks and the nesting scan over each spec document |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Shared | Describes the rule, its error severity and the nesting behavior it reports |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/anchor-contract.vitest.ts` | Vitest | Pins each anchor rule, including the nesting error and the adr-NNN allowance |

### Related

- [Heal spec docs anchor repair](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#heal-spec-docs-anchor-repair) - The repair that clears a nested questions anchor
- [Spec validation rule engine](#spec-validation-rule-engine) - The rule engine that runs ANCHORS_VALID with the other spec rules

## Completion-verdict freshness validation

Default-off strict validation rule that recomputes packet continuity fingerprints and flags stale completion claims after in-scope edits.

Completion freshness validation detects when a previously green completion claim becomes stale after packet-local edits.

The feature is default-off. `SPECKIT_COMPLETION_FRESHNESS` enables warn-first strict validation, and `SPECKIT_COMPLETION_FRESHNESS_ENFORCE` promotes stale freshness findings to blocking errors.

### How It Works

The validation helper recomputes a normalized continuity fingerprint from packet content, compares it with `_memory.continuity.session_dedup.fingerprint`, and checks packet-scoped dirty paths. Clean recomputes pass; stale fingerprints warn unless enforcement is enabled. Clock-drift cases are recognized as pass conditions.

`validate.sh --strict` wires the rule behind the flag, keeps flag-off output byte-identical, and uses the existing spec-doc structure helper to compute normalized fingerprint material.

### Implementation

| File | Layer | Role |
|---|---|---|
| `runtime/cli/validation/continuity-freshness.ts` | Script | Fingerprint recompute, packet-scoped dirty paths, warn/enforce behavior |
| `runtime/lib/validation/spec-doc-structure.ts` | Shared | Normalized continuity fingerprint helper |
| `runtime/cli/spec/validate.sh` | Script | Strict validation rule wiring and flag gate |
| `references/validation/validation-rules.md` | Reference | Operator documentation for the rule and flags |
| `runtime/ENV-REFERENCE.md` | Reference | Documents completion freshness flags |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/tests/continuity-freshness.vitest.ts` | Automated test | Flag-off, stale warn, enforce error, clean recompute, and dirty-path coverage |
| `runtime/tests/spec-doc-structure.vitest.ts` | Automated test | Spec-doc fingerprint helper coverage |

### Related

- [Strict validation add-ons: continuity freshness and evidence markers](#strict-validation-add-ons-continuity-freshness-and-evidence-markers) - Strict validation add-ons
- [Completion verification workflow](#completion-verification-workflow)

## Completion verification workflow

Checklist completion verifier that enforces P0/P1 completion, evidence markers and priority tagging, with JSON or human-readable status output.

Completion Verification Workflow is the spec-kit completion gate that decides whether a spec folder is ready to be claimed as finished. It audits the verification checklist inside a target spec folder's `tasks.md`, counts checkbox items by priority, reads the acceptance-criteria table when that document exists, and blocks completion when critical or required work is missing or a criterion is not closed.

The workflow is stricter than a plain checkbox counter. It understands inherited priority context from Markdown headings, treats untagged checklist items as blocking, and requires evidence markers on completed P0 and P1 items before the workflow returns a passing status.

### How It Works

#### Entry Point & Routing

`check-completion.sh` takes a spec-folder path plus optional `--json`, `--strict`, and `--quiet` flags. It normalizes the folder path, verifies the directory exists, and then looks for the verification section of `tasks.md`, scoped by its protocol anchor, at the folder root. The completion-evidence sentinel spawns it with `--json` on every completion claim.

#### Edge Cases & Caveats

If `tasks.md` carries no verification section, the script exits `0` and prints a Level 1-style advisory instead of failing hard. That means the workflow treats a missing checklist as acceptable for lightweight specs, while still enforcing checklist structure whenever the section exists. An `acceptance-criteria.md` with an `Unmet` row, or a waiver naming no decision record, returns `AC_UNMET` once the checklist itself passes.

#### Core Behavior

When a checklist is present, the parser scans Markdown headings and checkbox lines together. Priority can come from inline `[P0]`, `[P1]`, or `[P2]` tags on the item itself, or it can be inherited from the most recent heading that starts with `P0`, `P1`, or `P2`. Untagged items remain blocking because the workflow treats missing priority context as a completion rule violation.

Completed P0 and P1 items must carry evidence. The workflow accepts multiple evidence markers, including `[EVIDENCE:]`, `| Evidence:`, `(verified)`, `(tested)`, `(confirmed)`, deferred markers, or visible checkmark glyphs. If a P0 or P1 item is checked without evidence, the final status becomes `EVIDENCE_MISSING`.

Status calculation follows a fixed priority order:

1. `P0_INCOMPLETE`
2. `P1_INCOMPLETE`
3. `P2_INCOMPLETE` when `--strict` is enabled
4. `PRIORITY_CONTEXT_MISSING`
5. `EVIDENCE_MISSING`
6. `COMPLETE`

#### Post-Action Behavior

The human-readable mode prints a colored summary with a per-priority breakdown, blocking reasons, and a final "READY FOR COMPLETION" or "BLOCKED" result. JSON mode emits totals, percentages, per-priority counts, and quality-gate fields for missing priority context and missing evidence. Quiet mode suppresses the report and preserves exit-code-only usage for automation.

Exit behavior is intentionally narrow: `0` means completion is allowed, `1` means the checklist exists but the gate failed, and `2` means argument or path errors such as an unknown option or missing spec folder.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh` | Script | Parses `checklist.md`, derives priority state, enforces evidence rules, and returns human-readable or JSON completion status |

### Related

- [Template compliance contract enforcement](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-compliance-contract-enforcement)

## Measured behavior block

Warns when a spec.md stamped v2.4 or later leaves its measured-behavior block without command output or a reasoned N/A, and never fails a strict run.

The measured behavior block is the part of `spec.md` where an author pastes the command that shows the current behavior and its verbatim output. The `MEASURED_BEHAVIOR` rule warns when that block is missing or holds nothing a reader could check.

The block exists so a number the spec states about current behavior is quoted from a run instead of recalled. The rule is a warning, so a planning commit can land with the block still open, and strict validation still reports `passed: true`.

### How It Works

#### Applicability

The rule reads the first `SPECKIT_TEMPLATE_SOURCE` line in the first 70 lines of `spec.md`. It applies only when that line names `spec-core` at v2.4 or later, and it compares major and minor as numbers, so v2.10 and v3.0 apply. An older stamp, another template source or no stamp at all passes as not applicable, because those documents were written before the block existed. A packet with no `spec.md` is not applicable either.

#### The Block State

The rule looks inside the `measured-behavior` anchor and sorts the block into one of three states.

| State | What the block holds | Verdict |
|-------|----------------------|---------|
| Filled | A fenced line that is not blank and not an unfilled value token, or an `N/A:` line with a reason after the colon | Pass |
| Empty | An anchor whose fence is empty, holds only an unfilled value token, or carries a bare `N/A:` | Warn |
| Absent | No `measured-behavior` anchor in `spec.md` | Warn |

A fence opens with backticks or tildes at any indent and closes on the same character. An `N/A:` line counts only outside a fence.

#### Severity

The rule never reports a failure. An absent or empty block is a `warn` entry whose remediation says to run the command and paste the command with its output into the fence, or to write an `N/A:` line that gives the reason. The strict JSON run keeps `passed: true` unless another rule reports an error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-measured-behavior.sh` | Script | Reads the stamp and the anchor and returns the rule entry |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Registry | Declares the rule at warn severity |
| `.skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` | Template | Carries the anchor, the heading and the fill line |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/measured-behavior-rule.vitest.ts` | Vitest | Drives the absent, empty, filled and not-applicable states |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/measured-behavior-warns-unfilled.md` | Manual playbook | Scenario 485, the warning on a fresh scaffold |

### Related

- [Spec validation rule engine](#spec-validation-rule-engine) - the engine that runs the rule
- [Versioned placeholder gate](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#versioned-placeholder-gate) - the sibling rule that reads the same template stamp

## Progressive validation for spec documents

A 4-level pipeline, detect, auto-fix, suggest, report, layered on top of `validate.sh`.

Progressive validation runs a 4-level pipeline (detect, auto-fix, suggest, report) on top of `validate.sh` for spec documents.

This tool checks your project documents for problems in four steps: find issues, fix the easy ones automatically, suggest fixes for the harder ones and write up a report. It works like a spell-checker that also auto-corrects obvious typos and highlights the rest for you to review.

### How It Works

The `progressive-validate.sh` wrapper in `runtime/cli/spec/` runs a 4-level pipeline on top of `validate.sh`:

1. **Detect (Level 1)** delegates validation to `validate.sh` and captures the compatible detect exit status.
2. **Auto-fix (Level 2)** applies safe mechanical fixes (date placeholders, heading normalization, whitespace/line-ending normalization) with logged before/after diffs.
3. **Suggest (Level 3)** derives remediation guidance for non-automatable failures from JSON validation output.
4. **Report (Level 4)** emits a consolidated human or JSON summary including detect outcome, auto-fixes and suggestions.

Flags include `--level N`, `--dry-run`, `--json`, `--strict`, `--quiet` and `--verbose`. Exit code behavior matches `validate.sh`: **0 = pass, 1 = warnings, 2 = errors** (with `--strict`, warnings are promoted to exit 2).

When `SPECKIT_SKIP_VALIDATION` switches validation off, detect runs no rule and the JSON report says `"skipped": true` beside `"passed": true`, so a reader can tell a switched-off run from a real pass. Auto-fix still runs, because the switch turns off checks, never the tools that write.

**Cross-reference**: The structural contracts validated by `validate.sh` are now codified in `references/validation/template-compliance-contract.md` and embedded as compact anchor-to-H2 mapping tables in all distributed-governance spec-authoring flow definitions. See `18-template-compliance-contract-enforcement.md` for the 3-layer enforcement architecture that ensures agents produce compliant documents at generation time.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/spec/progressive-validate.sh` | Script | Progressive 4-level validation wrapper around validate.sh |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/tests/progressive-validation.vitest.ts` | Automated test | Pipeline prerequisites, detect behavior, auto-fix transforms/diff logging, suggest guidance, report output modes, exit code contract, dry-run semantics, edge-case handling and level progression |

### Feature Test Coverage

| Test Group | Coverage Area |
|------------|---------------|
| `CHK-PI-B2-001` | Level 1 detect execution, missing-file detection, JSON detect output, non-mutation at detect-only |
| `CHK-PI-B2-002` | Level 2 date auto-fix (`YYYY-MM-DD`, `[DATE]`, `date: TBD`) |
| `CHK-PI-B2-003` | Level 2 heading-level normalization and relative heading preservation |
| `CHK-PI-B2-004` | Level 2 whitespace normalization (trim trailing spaces, CRLF→LF, terminal newline) |
| `CHK-PI-B2-005` | Auto-fix audit logging with typed entries and diff output in JSON/human reports |
| `CHK-PI-B2-006` | Level 3 suggestion generation and remediation guidance presence |
| `CHK-PI-B2-007` | Level 4 report shape (JSON keys, human summary, quiet output, dry-run reflection) |
| `CHK-PI-B2-008` | Exit code compatibility (0/1/2), strict-mode escalation and cross-level consistency |
| `CHK-PI-B2-009` | Dry-run no-write guarantee with proposed-fix reporting |
| `CHK-PI-B2-010` | Backward-compatibility of direct `validate.sh` callers |
| `Pipeline Level Progression` | Level sequencing checks for level 2/3 behavior and level 4 defaulting |

### Related

- [Architecture boundary enforcement](feature-catalog-tooling-and-scripts-code-guards.md#architecture-boundary-enforcement)

## Spec validation rule engine

Validation orchestrator that detects spec level, loads configured or alphabetical rule scripts, applies severity policy, supports recursive phase validation, and emits human-readable or JSON results.

Spec Validation Rule Engine is the executable validation surface behind Spec Kit's documentation quality gates.

The engine has two parts with a firm division. `validate.sh` is a front-end: it resolves arguments and the set of folders to validate, then hands every rule decision to the compiled orchestrator at `runtime/lib/validation/orchestrator.ts`. The orchestrator detects the target spec level, runs the rules, and aggregates the result into terminal-friendly output or JSON.

The front-end deliberately implements no rules of its own. It used to carry a second, independent implementation of the same rule set, chosen between by environment; the two disagreed, so a packet's verdict depended on how the caller's shell was configured. One engine is the point.

### How It Works

#### Entry Point & Routing

`validate.sh` first parses its CLI flags for JSON, strict, verbose, quiet, recursive and archive-inclusive modes, then checks two skip controls: `SPECKIT_SKIP_VALIDATION`, read from the environment or `.skilled/hooks/hook-flags.env`, and `SPECKIT_VALIDATION=false`. A skipped run runs no rule and exits 0. Under `--json` it still prints a report, marked `skipped: true` with one info entry and no errors, so a caller that parses the output is never handed an empty stdout. Otherwise it resolves the folder set and delegates. A compiled build is preferred; a source-only checkout runs the orchestrator through the TypeScript loader. When neither is available it exits `3` asking for a build rather than answering with a different rule set.

Rule inventory lives in `runtime/cli/lib/validator-registry.json`, which carries each rule's id, aliases, script path, severity, and category. The orchestrator implements the most common rules natively and shells out to the registry for the rest, so duplication is bounded to the handful implemented twice rather than all of them.

Rule selection is deterministic. By default every registry rule runs except those marked `skip`, plus the rules marked `strict_only` when `--strict` is passed. `SPECKIT_RULES` narrows the run to a named subset, canonicalizing aliases and hyphenated spellings. It selects *which* rules run and never *how* a rule decides, so a narrowed run cannot change a verdict on any rule it includes. A name the registry does not recognise is a hard error: a subset that matched nothing would otherwise report a clean pass for a packet no rule had examined.

Registry dispatch is guarded. For each rule the orchestrator resolves the real path, verifies it remains inside the rules directory (or the compiled validation directory for Node rules), and refuses anything that escapes. Shell rules report through `RULE_NAME`, `RULE_STATUS`, `RULE_MESSAGE`, `RULE_DETAILS`, and `RULE_REMEDIATION`, which the orchestrator converts into pass, warn, error, or info entries. Detail lines print whenever a rule produced any, because a finding that will not say what it found cannot be acted on.

#### Quality Gates & Validation

Severity comes from the registry, not from a table in the front-end. Missing files, placeholders, anchor issues, table-of-contents policy, template-header mismatches, and spec-doc integrity failures are errors. Section, priority, evidence, and phase-link issues are warnings. Level declaration is informational. `--strict` upgrades warning-bearing runs into exit-code failure without changing the underlying rule outputs.

On a `--strict` run, a Draft packet whose every error is a derived-metadata one gets one `repair-derived.cjs --apply` run and a second validation before the report prints, unless `CI`, a `SPECKIT_RULES` subset or `SPECKIT_DRAFT_AUTO_REPAIR` turns it off. See [draft-auto-repair](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#draft-auto-repair).

Level detection belongs to the orchestrator. It first looks for explicit level markers in `spec.md`, including `<!-- SPECKIT_LEVEL: ... -->`, metadata tables, bullet metadata, YAML frontmatter, or line-anchored `Level:` text. A `<!-- SPECKIT_LEVEL: review -->` marker selects the lean review-record path, which requires only `spec.md` plus `review/review-report.md` and waives the `plan.md`, `tasks.md` and `implementation-summary.md` requirements that apply to numbered levels. The review marker is the only entry into that path, so no inferred folder reaches it. If no explicit declaration is present, it infers Level 3 from `decision-record.md`, Level 2 from `checklist.md`, and Level 1 otherwise.

Phase awareness sits in the front-end. If the target folder contains child directories matching `NNN-*/`, recursive validation is auto-enabled unless `--no-recursive` is passed. The parent is validated first, then each child phase with its own detected level, and the run's exit code is the worst of them. A caller can declare exactly which children a recursive run must cover by pointing `SPECKIT_CHILD_MANIFEST_FILE` at a hashed manifest, so a child cannot be added or dropped without the declaration changing with it. In JSON mode each folder emits its own report object rather than one wrapper.

Archived packets are validated only on request. `--recursive --include-archive` adds the numbered packets in the `z_archive/` of the folder given to the run, and for a track root it also adds the packets in the `z_archive/` of each declared sub-track. A default recursive run is unchanged. `--include-archive` without `--recursive` exits 2 with a usage line, and a `z_archive/` or an archived packet that is a symlink is not followed.

The engine therefore behaves as one validator with a thin front-end: a single place where rules are decided, a registry that names them, and optional recursive traversal across phased spec packets.

#### Edge Cases & Caveats

Four registry rules run only under `--strict`: `CONTINUITY_FRESHNESS`, `EVIDENCE_STATE_FINGERPRINT`, `GENERATED_METADATA_INTEGRITY` and `GENERATED_METADATA_DRIFT`. Malformed `[EVIDENCE:...]` markers are not a registry rule. The standalone `evidence-marker-audit.ts` reports them. See [Strict validation add-ons: continuity freshness and evidence markers](#strict-validation-add-ons-continuity-freshness-and-evidence-markers).

A linked `upgrade-baseline.json` is not applied: its findings are not read, and the validator reports `UPGRADE_BASELINE_LINK` as a warning.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | Orchestrator | Parses flags and config, detects level, resolves rule order, sources rule scripts, aggregates results, and handles recursive phase validation, including archived packets under `--include-archive` |
| `.skilled/skills/system-spec-kit/runtime/cli/validation/continuity-freshness.ts` | Validation helper | Warns when `_memory.continuity.last_updated_at` lags `graph-metadata.json.derived.last_save_at` |
| `.skilled/skills/system-spec-kit/runtime/cli/validation/evidence-marker-audit.ts` | Validation helper | Bracket-depth evidence-marker parser used for audit and repair sweeps |

### Rule Inventory

> **Representative subset.** The table below is an illustrative sample of rule scripts, not the full set. The authoritative, complete rule roster — including `check-ac-coverage.sh` (advisory `AC_COVERAGE`, default-on) — is the registry at `runtime/cli/lib/validator-registry.json`.

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-ai-protocols.sh` | Validation rule | Rule script discovered and executed by the orchestrator for the AI protocols domain |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-complexity.sh` | Validation rule | Rule script discovered and executed by the orchestrator for complexity matching |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-files.sh` | Validation rule | Rule script discovered and executed by the orchestrator for required file checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-folder-naming.sh` | Validation rule | Rule script discovered and executed by the orchestrator for folder naming checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-frontmatter.sh` | Validation rule | Rule script discovered and executed by the orchestrator for frontmatter validation |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-level-match.sh` | Validation rule | Rule script discovered and executed by the orchestrator for level matching checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-level.sh` | Validation rule | Rule script discovered and executed by the orchestrator for level declaration checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-links.sh` | Validation rule | Wikilink integrity scan over the skill's own markdown, registered as `LINKS_VALID`; also runs by hand over any skill tree |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-placeholders.sh` | Validation rule | Rule script discovered and executed by the orchestrator for placeholder detection |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-spec-doc-integrity.sh` | Validation rule | Rule script discovered and executed by the orchestrator for spec document integrity checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-template-source.sh` | Validation rule | Rule script discovered and executed by the orchestrator for template-source validation |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-toc-policy.sh` | Validation rule | Rule script discovered and executed by the orchestrator for table-of-contents policy checks |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/validate-archive-recursive.vitest.ts` | Vitest | Covers `--include-archive` for a track, a declared sub-track and a phase parent, the refusal without `--recursive` and a symlinked `z_archive/` |

### Related

- [Spec lifecycle automation](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#spec-lifecycle-automation)

## Strict validation add-ons: continuity freshness and evidence markers

Extends `validate.sh --strict` with strict-only checks for continuity freshness, evidence state and generated metadata, next to a standalone evidence-marker audit.

`validate.sh --strict` runs four rules that a default run leaves out. They check whether a completion claim, a verified row or a generated metadata file still matches the packet as it is now.

A standalone audit script sits next to them. It finds malformed `[EVIDENCE:...]` markers and can repair those that close with `)`. It is not part of the strict run.

### How It Works

The four rules carry `strict_only` in `runtime/cli/lib/validator-registry.json`.

1. `CONTINUITY_FRESHNESS` compares a completion claim with the fingerprint stored in `implementation-summary.md` and with the packet's uncommitted changes. A packet without a completion claim gets a timestamp check, which warns when `_memory.continuity.last_updated_at` lags `derived.last_save_at` in `graph-metadata.json` by more than 10 minutes. The rule is off until `SPECKIT_COMPLETION_FRESHNESS` is set. A stale claim is a warning, or an error with `SPECKIT_COMPLETION_FRESHNESS_ENFORCE`.
2. `EVIDENCE_STATE_FINGERPRINT` warns when a finished task or a `Met` acceptance row was verified at a commit that a Watch Set path has since moved past, or when the row's text no longer matches its recorded digest. It is on by default and `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` turns it off.
3. `GENERATED_METADATA_INTEGRITY` checks `description.json` and `graph-metadata.json` against their schemas, path prefixes and status values. A violation is an error, or a non-blocking report with `SPECKIT_GENERATED_METADATA_GRANDFATHER`. A complete status that the completion evidence does not support is only reported until `SPECKIT_STATUS_COMPLETION_CONSISTENCY_GATE` is set.
4. `GENERATED_METADATA_DRIFT` derives the description and causal summary again and compares them with the stored ones. Drift is an error while `SPECKIT_GENERATED_METADATA_DRIFT_GATE` is on, which is the default.

The audit script is `runtime/cli/validation/evidence-marker-audit.ts`. It counts bracket depth, so parentheses inside the evidence text do not raise a false finding. It reports markers that close with `)` and markers that never close, and a plain report run exits 1 when it finds one. With `--json` only a marker that never closes exits 1. `--rewrap` turns a wrong closing `)` into `]`. Markers that never close stay a manual fix.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/spec/validate.sh` | Orchestrator | Entry point that passes `--strict` to the compiled validator |
| `runtime/cli/lib/validator-registry.json` | Registry | Marks the four rules `strict_only` |
| `runtime/cli/validation/continuity-freshness.ts` | Validation rule | Checks a completion claim or, without one, the continuity timestamp |
| `runtime/cli/validation/evidence-state-fingerprint.ts` | Validation rule | Checks verified rows against the Watch Set paths |
| `runtime/cli/validation/generated-metadata-integrity.ts` | Validation rule | Checks generated metadata against schemas and invariants |
| `runtime/cli/validation/generated-metadata-drift.ts` | Validation rule | Compares stored synopsis fields with a fresh derivation |
| `runtime/cli/validation/evidence-marker-audit.ts` | Script | Audits and repairs malformed evidence markers, run by hand |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/continuity-freshness.vitest.ts` | Automated test | Continuity timestamp warning behavior |
| `runtime/tests/continuity-freshness.vitest.ts` | Automated test | Completion claim, enforce and opt-in behavior |
| `runtime/cli/tests/evidence-state-fingerprint.vitest.ts` | Automated test | Verified row and Watch Set behavior |
| `runtime/cli/tests/generated-metadata-drift.vitest.ts` | Automated test | Synopsis drift behavior |
| `runtime/cli/tests/evidence-marker-audit.vitest.ts` | Automated test | Bracket-depth audit behavior |

### Related

- [Research metadata backfill](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#research-metadata-backfill)
