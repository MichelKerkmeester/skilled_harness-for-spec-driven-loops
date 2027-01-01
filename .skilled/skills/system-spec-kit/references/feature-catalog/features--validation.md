---
title: "Spec Kit: Tooling and scripts, validation"
description: "Feature catalog for the tooling and scripts category of the system-spec-kit skill."
version: 2.1.8.0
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

# Spec Kit: Tooling and scripts, validation

[All features](feature-catalog.md) · [Anchor integrity and nesting check](#anchor-integrity-and-nesting-check) · [Completion-verdict freshness validation](#completion-verdict-freshness-validation) · [Completion verification workflow](#completion-verification-workflow) · [Measured behavior block](#measured-behavior-block) · [Progressive validation for spec documents](#progressive-validation-for-spec-documents) · [Spec validation rule engine](#spec-validation-rule-engine) · [Strict validation add-ons: continuity freshness and evidence markers](#strict-validation-add-ons-continuity-freshness-and-evidence-markers)

---

## Anchor integrity and nesting check

This rule guards the anchor markers in spec documents. Retrieval chunks a document by its anchors, so a nested anchor makes retrieval return the wrong region. ANCHORS_VALID fails a document whose anchors are not well formed.

### How it works

#### Integrity findings

- The rule checks the anchor markers in each spec document whose template defines anchors. It ignores fenced code blocks.
- A document that carries no anchors is an error, and so are an anchor opened twice, an anchor that is never closed, a closer with no opener and a closer that outnumbers its opener.
- Nesting is an error too, next to the duplicate, unclosed and unopened findings that the same rule already reports.

#### Required sections

- A document whose `SPECKIT_TEMPLATE_SOURCE` stamp reads v2.3 or later must carry each anchor its rendered template requires.
- Each missing anchor is an error that names the anchor and the `## <heading>` to restore, so a packet with a whole section deleted no longer passes.
- Sections under an `L2:`, `L3:`, `L3+:` or `FIX ADDENDUM:` heading are optional, and `decision-record.md` requires none.
- A document stamped v2.2 or earlier, or unstamped, keeps the integrity-only check.

#### Nesting findings

- A nesting finding names the anchor and the anchor it sits inside, or the anchor that is still open when a closer arrives.
- The check reports an anchor opened inside another anchor, a closer that arrives before its opener and a closer for an anchor that is not the innermost open anchor.
- The one allowed nesting is an `adr-NNN` anchor holding `adr-NNN-*` anchors, which is the per-decision layout of a decision record.

#### Output

- The rule reports the number of integrity issues in its summary and lists each finding beneath it.
- A spec document with any finding fails the rule, and `validate.sh --strict` then reports `RESULT: FAILED`.
- The nested questions layout is the common case, and the anchor repair in the healer moves that opener back above its heading.

### Limits

- The rule does not compare anchor order against the template. It checks that the markers form well-formed regions.
- Markers quoted inside inline code are ignored by the nesting check, so a documentation example is not read as structure.
- A phase parent keeps its lean document set exemption, and the research and review workflow documents are skipped as free-form.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Code | Runs the ANCHORS_VALID rule, the integrity checks and the nesting scan over each spec document |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Config | Describes the rule, its error severity and the nesting behavior it reports |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/anchor-contract.vitest.ts` | Test | Pins each anchor rule, including the nesting error and the adr-NNN allowance |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/anchors-valid-nested-anchor.md` | Playbook | Scenario that names this feature |

### Related

- [Heal spec docs anchor repair](features--repair-and-upgrade.md#heal-spec-docs-anchor-repair) - The repair that clears a nested questions anchor
- [Spec validation rule engine](#spec-validation-rule-engine) - The rule engine that runs ANCHORS_VALID with the other spec rules

---

## Completion-verdict freshness validation

Turn this on when you want to know whether a finished packet still matches its completion claim. It detects when a previously green completion claim becomes stale after packet-local edits. The feature is default-off.

### How it works

- `SPECKIT_COMPLETION_FRESHNESS` enables warn-first strict validation, and `SPECKIT_COMPLETION_FRESHNESS_ENFORCE` promotes stale freshness findings to blocking errors.
- The validation helper recomputes a normalized continuity fingerprint from packet content, compares it with `_memory.continuity.session_dedup.fingerprint` and checks packet-scoped dirty paths.
- Clean recomputes pass. Stale fingerprints warn unless enforcement is enabled.
- `validate.sh --strict` wires the rule behind the flag and keeps flag-off output byte-identical.
- It uses the existing spec-doc structure helper to compute normalized fingerprint material.

### Limits

- The rule is default-off, so a default run never reports it.
- Clock-drift cases are recognized as pass conditions.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/validation/continuity-freshness.ts` | Code | Fingerprint recompute, packet-scoped dirty paths, warn/enforce behavior |
| `runtime/lib/validation/spec-doc-structure.ts` | Code | Normalized continuity fingerprint helper |
| `runtime/cli/spec/validate.sh` | Code | Strict validation rule wiring and flag gate |
| `references/validation/validation-rules.md` | Document | Operator documentation for the rule and flags |
| `runtime/ENV-REFERENCE.md` | Document | Documents completion freshness flags |
| `runtime/tests/continuity-freshness.vitest.ts` | Test | Flag-off, stale warn, enforce error, clean recompute and dirty-path coverage |
| `runtime/tests/spec-doc-structure.vitest.ts` | Test | Spec-doc fingerprint helper coverage |

### Related

- [Strict validation add-ons: continuity freshness and evidence markers](#strict-validation-add-ons-continuity-freshness-and-evidence-markers) - Strict validation add-ons
- [Completion verification workflow](#completion-verification-workflow)

---

## Completion verification workflow

Run this before you claim a spec folder is finished. It reads the verification checklist in `tasks.md`, counts the checkbox items by priority and reads the acceptance-criteria table when that document exists. It blocks the claim when critical or required work is missing or a criterion is not closed.

**Example:** `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh .skilled/skills/system-spec-kit/runtime/cli/test-fixtures/063-template-compliant-level3 --json`

### How it works

#### Entry point

- `check-completion.sh` takes a spec-folder path plus optional `--json`, `--strict` and `--quiet` flags.
- It normalizes the folder path, verifies the directory exists and then looks for the verification section of `tasks.md`, scoped by its protocol anchor, at the folder root.
- The completion-evidence sentinel spawns it with `--json` on every completion claim.

#### Priorities and evidence

- The workflow is stricter than a plain checkbox counter.
- The parser scans Markdown headings and checkbox lines together. Priority comes from inline `[P0]`, `[P1]` or `[P2]` tags on the item itself, or from the most recent heading that starts with `P0`, `P1` or `P2`.
- Untagged items remain blocking, because the workflow treats missing priority context as a completion rule violation.
- Completed `P0` and `P1` items must carry evidence. Accepted markers include `[EVIDENCE:]`, `| Evidence:`, `(verified)`, `(tested)`, `(confirmed)`, deferred markers and visible checkmark glyphs.
- A checked `P0` or `P1` item without evidence makes the final status `EVIDENCE_MISSING`.

#### Status order

Status calculation follows a fixed priority order:

1. `P0_INCOMPLETE`
2. `P1_INCOMPLETE`
3. `P2_INCOMPLETE` when `--strict` is enabled
4. `PRIORITY_CONTEXT_MISSING`
5. `EVIDENCE_MISSING`
6. `COMPLETE`

#### Output

- The human-readable mode prints a colored summary with a per-priority breakdown, blocking reasons and a final "READY FOR COMPLETION" or "BLOCKED" result.
- JSON mode emits totals, percentages, per-priority counts and quality-gate fields for missing priority context and missing evidence.
- Quiet mode suppresses the report and preserves exit-code-only usage for automation.
- Exit `0` means completion is allowed. Exit `1` means the checklist exists but the gate failed. Exit `2` means argument or path errors such as an unknown option or missing spec folder.

### Limits

- If `tasks.md` carries no verification section, the script exits `0` and prints a Level 1-style advisory instead of failing hard. A missing checklist is acceptable for lightweight specs, while checklist structure is enforced whenever the section exists.
- An `acceptance-criteria.md` with an `Unmet` row, or a waiver naming no decision record, returns `AC_UNMET` once the checklist itself passes.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh` | Code | Parses `checklist.md`, derives priority state, enforces evidence rules and returns human-readable or JSON completion status |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/completion-verification-workflow.md` | Playbook | Tries the missing-checklist advisory, the COMPLETE status and evidence-aware blocking |

### Related

- [Template compliance contract enforcement](features--templates-and-frontmatter.md#template-compliance-contract-enforcement)

---

## Measured behavior block

Use this to keep the current-behavior numbers in a spec honest. The measured behavior block is the part of `spec.md` where an author pastes the command that shows the current behavior and its verbatim output, so a number is quoted from a run instead of recalled. The `MEASURED_BEHAVIOR` rule warns when that block is missing or holds nothing a reader could check.

### How it works

#### Applicability

- The rule reads the first `SPECKIT_TEMPLATE_SOURCE` line in the first 70 lines of `spec.md`.
- It applies only when that line names `spec-core` at v2.4 or later, and it compares major and minor as numbers, so v2.10 and v3.0 apply.
- An older stamp, another template source or no stamp at all passes as not applicable, because those documents were written before the block existed.
- A packet with no `spec.md` is not applicable either.

#### Block state

The rule looks inside the `measured-behavior` anchor and sorts the block into one of three states.

| State | What the block holds | Verdict |
|---|---|---|
| Filled | A fenced line that is not blank and not an unfilled value token, or an `N/A:` line with a reason after the colon | Pass |
| Empty | An anchor whose fence is empty, holds only an unfilled value token, or carries a bare `N/A:` | Warn |
| Absent | No `measured-behavior` anchor in `spec.md` | Warn |

- A fence opens with backticks or tildes at any indent and closes on the same character. An `N/A:` line counts only outside a fence.

#### Severity

- The rule never reports a failure.
- An absent or empty block is a `warn` entry whose remediation says to run the command and paste the command with its output into the fence, or to write an `N/A:` line that gives the reason.
- The strict JSON run keeps `passed: true` unless another rule reports an error.

### Limits

- The rule is a warning, so a planning commit can land with the block still open.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-measured-behavior.sh` | Code | Reads the stamp and the anchor and returns the rule entry |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Config | Declares the rule at warn severity |
| `.skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` | Code | Carries the anchor, the heading and the fill line |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/measured-behavior-rule.vitest.ts` | Test | Drives the absent, empty, filled and not-applicable states |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/measured-behavior-warns-unfilled.md` | Playbook | Scenario 485, the warning on a fresh scaffold |

### Related

- [Spec validation rule engine](#spec-validation-rule-engine) - the engine that runs the rule
- [Versioned placeholder gate](features--templates-and-frontmatter.md#versioned-placeholder-gate) - the sibling rule that reads the same template stamp

---

## Progressive validation for spec documents

Use this when spec documents need a validation pass with cleanup. The `progressive-validate.sh` wrapper in `runtime/cli/spec/` runs a 4-level pipeline on top of `validate.sh` and writes a report at the end.

### How it works

1. **Detect (Level 1)** delegates validation to `validate.sh` and captures the compatible detect exit status.
2. **Auto-fix (Level 2)** applies safe mechanical fixes (date placeholders, heading normalization, whitespace and line-ending normalization) with logged before/after diffs.
3. **Suggest (Level 3)** derives remediation guidance for non-automatable failures from JSON validation output.
4. **Report (Level 4)** emits a consolidated human or JSON summary including detect outcome, auto-fixes and suggestions.

- Flags include `--level N`, `--dry-run`, `--json`, `--strict`, `--quiet` and `--verbose`.
- Exit code behavior matches `validate.sh`: 0 = pass, 1 = warnings, 2 = errors. With `--strict`, warnings are promoted to exit 2.
- When `SPECKIT_SKIP_VALIDATION` switches validation off, detect runs no rule and the JSON report says `"skipped": true` beside `"passed": true`, so a reader can tell a switched-off run from a real pass. Auto-fix still runs, because the switch turns off checks, never the tools that write.
- The structural contracts validated by `validate.sh` are codified in `references/validation/template-compliance-contract.md` and embedded as compact anchor-to-H2 mapping tables in all distributed-governance spec-authoring flow definitions. See `18-template-compliance-contract-enforcement.md` for the 3-layer enforcement architecture that ensures agents produce compliant documents at generation time.

#### Feature test coverage

| Test Group | Coverage Area |
|---|---|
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

### Limits

- Detect alone does not mutate files, and `--dry-run` writes nothing while it still reports the proposed fixes.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/spec/progressive-validate.sh` | Code | Progressive 4-level validation wrapper around validate.sh |
| `runtime/tests/progressive-validation.vitest.ts` | Test | Pipeline prerequisites, detect behavior, auto-fix transforms/diff logging, suggest guidance, report output modes, exit code contract, dry-run semantics, edge-case handling and level progression |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/recursive-phase-validation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/progressive-validation-for-spec-documents-pi-b2.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/phase-detection-scoring.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/phase-command-workflow.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/main-agent-review-and-verdict-handoff.md` | Playbook | Scenario that names this feature |

### Related

- [Template compliance contract enforcement](features--templates-and-frontmatter.md#template-compliance-contract-enforcement) - The contract that the validated structural rules come from

---

## Spec validation rule engine

Use this to validate a spec folder. The spec validation rule engine is the executable validation surface behind Spec Kit's documentation quality gates. `validate.sh` is its front-end. It resolves arguments and the set of folders to validate, then hands every rule decision to the compiled orchestrator at `runtime/lib/validation/orchestrator.ts`. The orchestrator detects the target spec level, runs the rules and aggregates the result into terminal-friendly output or JSON.

**Example:** `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/test-fixtures/063-template-compliant-level3 --json`

### How it works

#### Entry point and skip controls

- `validate.sh` first parses its CLI flags for JSON, strict, verbose, quiet, recursive and archive-inclusive modes.
- It then checks two skip controls: `SPECKIT_SKIP_VALIDATION`, read from the environment or `.skilled/hooks/hook-flags.env`, and `SPECKIT_VALIDATION=false`.
- A skipped run runs no rule and exits 0. Under `--json` it still prints a report, marked `skipped: true` with one info entry and no errors, so a caller that parses the output is never handed an empty stdout.
- Otherwise it resolves the folder set and delegates. A compiled build is preferred, and a source-only checkout runs the orchestrator through the TypeScript loader.
- The front-end deliberately implements no rules of its own. It used to carry a second, independent implementation of the same rule set, chosen between by environment. The two disagreed, so a packet's verdict depended on how the caller's shell was configured. One engine is the point.

#### Rule inventory and selection

- Rule inventory lives in `runtime/cli/lib/validator-registry.json`, which carries each rule's id, aliases, script path, severity and category.
- The orchestrator loads configured or alphabetical rule scripts.
- The orchestrator implements the most common rules natively and shells out to the registry for the rest, so duplication is bounded to the handful implemented twice rather than all of them.
- Rule selection is deterministic. By default every registry rule runs except those marked `skip`, plus the rules marked `strict_only` when `--strict` is passed.
- Four registry rules run only under `--strict`: `CONTINUITY_FRESHNESS`, `EVIDENCE_STATE_FINGERPRINT`, `GENERATED_METADATA_INTEGRITY` and `GENERATED_METADATA_DRIFT`.
- `SPECKIT_RULES` narrows the run to a named subset, canonicalizing aliases and hyphenated spellings. It selects which rules run and never how a rule decides, so a narrowed run cannot change a verdict on any rule it includes.

#### Dispatch

- For each rule the orchestrator resolves the real path, verifies it remains inside the rules directory (or the compiled validation directory for Node rules) and refuses anything that escapes.
- Shell rules report through `RULE_NAME`, `RULE_STATUS`, `RULE_MESSAGE`, `RULE_DETAILS` and `RULE_REMEDIATION`, which the orchestrator converts into pass, warn, error or info entries.
- Detail lines print whenever a rule produced any, because a finding that will not say what it found cannot be acted on.

#### Severity

- Severity comes from the registry, not from a table in the front-end.
- Missing files, placeholders, anchor issues, table-of-contents policy, template-header mismatches and spec-doc integrity failures are errors. Section, priority, evidence and phase-link issues are warnings. Level declaration is informational.
- `--strict` upgrades warning-bearing runs into exit-code failure without changing the underlying rule outputs.
- On a `--strict` run, a Draft packet whose every error is a derived-metadata one gets one `repair-derived.cjs --apply` run and a second validation before the report prints, unless `CI`, a `SPECKIT_RULES` subset or `SPECKIT_DRAFT_AUTO_REPAIR` turns it off.

#### Level detection

- The orchestrator first looks for explicit level markers in `spec.md`, including `<!-- SPECKIT_LEVEL: ... -->`, metadata tables, bullet metadata, YAML frontmatter or line-anchored `Level:` text.
- A `<!-- SPECKIT_LEVEL: review -->` marker selects the lean review-record path, which requires only `spec.md` plus `review/review-report.md` and waives the `plan.md`, `tasks.md` and `implementation-summary.md` requirements that apply to numbered levels.
- The review marker is the only entry into that path, so no inferred folder reaches it.
- If no explicit declaration is present, it infers Level 3 from `decision-record.md`, Level 2 from `checklist.md` and Level 1 otherwise.

#### Recursive and archived packets

- Phase awareness sits in the front-end. If the target folder contains child directories matching `NNN-*/`, recursive validation is auto-enabled unless `--no-recursive` is passed.
- The parent is validated first, then each child phase with its own detected level, and the run's exit code is the worst of them.
- A caller can declare exactly which children a recursive run must cover by pointing `SPECKIT_CHILD_MANIFEST_FILE` at a hashed manifest, so a child cannot be added or dropped without the declaration changing with it.
- In JSON mode each folder emits its own report object rather than one wrapper.
- Archived packets are validated only on request. `--recursive --include-archive` adds the numbered packets in the `z_archive/` of the folder given to the run, and for a track root it also adds the packets in the `z_archive/` of each declared sub-track. A default recursive run is unchanged.
- The engine behaves as one validator with a thin front-end: a single place where rules are decided, a registry that names them and optional recursive traversal across phased spec packets.

### Limits

- A name the registry does not recognise is a hard error, because a subset that matched nothing would otherwise report a clean pass for a packet no rule had examined.
- `--include-archive` without `--recursive` exits 2 with a usage line, and a `z_archive/` or an archived packet that is a symlink is not followed.
- When neither a compiled build nor the TypeScript loader is available, the run exits `3` asking for a build rather than answering with a different rule set.
- A linked `upgrade-baseline.json` is not applied. Its findings are not read, and the validator reports `UPGRADE_BASELINE_LINK` as a warning.
- Malformed `[EVIDENCE:...]` markers are not a registry rule. The standalone `evidence-marker-audit.ts` reports them.
- The rule scripts listed under Source are a representative subset. The authoritative, complete rule roster, including `check-ac-coverage.sh` (advisory `AC_COVERAGE`, default-on), is the registry at `runtime/cli/lib/validator-registry.json`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | Code | Parses flags and config, detects level, resolves rule order, sources rule scripts, aggregates results and handles recursive phase validation, including archived packets under `--include-archive` |
| `.skilled/skills/system-spec-kit/runtime/cli/validation/continuity-freshness.ts` | Code | Warns when `_memory.continuity.last_updated_at` lags `graph-metadata.json.derived.last_save_at` |
| `.skilled/skills/system-spec-kit/runtime/cli/validation/evidence-marker-audit.ts` | Code | Bracket-depth evidence-marker parser used for audit and repair sweeps |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-ai-protocols.sh` | Code | Rule script discovered and executed by the orchestrator for the AI protocols domain |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-complexity.sh` | Code | Rule script discovered and executed by the orchestrator for complexity matching |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-files.sh` | Code | Rule script discovered and executed by the orchestrator for required file checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-folder-naming.sh` | Code | Rule script discovered and executed by the orchestrator for folder naming checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-frontmatter.sh` | Code | Rule script discovered and executed by the orchestrator for frontmatter validation |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-level-match.sh` | Code | Rule script discovered and executed by the orchestrator for level matching checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-level.sh` | Code | Rule script discovered and executed by the orchestrator for level declaration checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-links.sh` | Code | Wikilink integrity scan over the skill's own markdown, registered as `LINKS_VALID` and also runs by hand over any skill tree |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-placeholders.sh` | Code | Rule script discovered and executed by the orchestrator for placeholder detection |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-spec-doc-integrity.sh` | Code | Rule script discovered and executed by the orchestrator for spec document integrity checks |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-template-source.sh` | Code | Rule script discovered and executed by the orchestrator for template-source validation |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-toc-policy.sh` | Code | Rule script discovered and executed by the orchestrator for table-of-contents policy checks |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/validate-archive-recursive.vitest.ts` | Test | Covers `--include-archive` for a track, a declared sub-track and a phase parent, the refusal without `--recursive` and a symlinked `z_archive/` |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-validation-rule-engine.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-validation-archive-reach.md` | Playbook | Scenario that names this feature |

### Related

- [Strict validation add-ons: continuity freshness and evidence markers](#strict-validation-add-ons-continuity-freshness-and-evidence-markers) - The four strict-only rules and the standalone marker audit
- [Draft auto-repair](features--repair-and-upgrade.md#draft-auto-repair) - The repair a strict run applies to a Draft packet
- [Spec lifecycle automation](features--lifecycle-and-decisions.md#spec-lifecycle-automation)

---

## Strict validation add-ons: continuity freshness and evidence markers

Use this to run the deeper checks on a packet. `validate.sh --strict` runs four rules that a default run leaves out. They check whether a completion claim, a verified row or a generated metadata file still matches the packet as it is now. A standalone audit script sits next to them and finds malformed `[EVIDENCE:...]` markers.

### How it works

The four rules carry `strict_only` in `runtime/cli/lib/validator-registry.json`.

#### CONTINUITY_FRESHNESS

- It compares a completion claim with the fingerprint stored in `implementation-summary.md` and with the packet's uncommitted changes.
- A packet without a completion claim gets a timestamp check, which warns when `_memory.continuity.last_updated_at` lags `derived.last_save_at` in `graph-metadata.json` by more than 10 minutes.
- The rule is off until `SPECKIT_COMPLETION_FRESHNESS` is set. A stale claim is a warning, or an error with `SPECKIT_COMPLETION_FRESHNESS_ENFORCE`.

#### EVIDENCE_STATE_FINGERPRINT

- It warns when a finished task or a `Met` acceptance row was verified at a commit that a Watch Set path has since moved past, or when the row's text no longer matches its recorded digest.
- It is on by default and `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` turns it off.

#### GENERATED_METADATA_INTEGRITY

- It checks `description.json` and `graph-metadata.json` against their schemas, path prefixes and status values.
- A violation is an error, or a non-blocking report with `SPECKIT_GENERATED_METADATA_GRANDFATHER`.
- A complete status that the completion evidence does not support is only reported until `SPECKIT_STATUS_COMPLETION_CONSISTENCY_GATE` is set.

#### GENERATED_METADATA_DRIFT

- It derives the description and causal summary again and compares them with the stored ones.
- Drift is an error while `SPECKIT_GENERATED_METADATA_DRIFT_GATE` is on, which is the default.

#### Evidence marker audit

- The audit script is `runtime/cli/validation/evidence-marker-audit.ts`. It counts bracket depth, so parentheses inside the evidence text do not raise a false finding.
- It reports markers that close with `)` and markers that never close. A plain report run exits 1 when it finds one.
- With `--json` only a marker that never closes exits 1.
- `--rewrap` turns a wrong closing `)` into `]`. Markers that never close stay a manual fix.

### Limits

- The standalone audit script is not part of the strict run. It runs by hand.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/spec/validate.sh` | Code | Entry point that passes `--strict` to the compiled validator |
| `runtime/cli/lib/validator-registry.json` | Config | Marks the four rules `strict_only` |
| `runtime/cli/validation/continuity-freshness.ts` | Code | Checks a completion claim or, without one, the continuity timestamp |
| `runtime/cli/validation/evidence-state-fingerprint.ts` | Code | Checks verified rows against the Watch Set paths |
| `runtime/cli/validation/generated-metadata-integrity.ts` | Code | Checks generated metadata against schemas and invariants |
| `runtime/cli/validation/generated-metadata-drift.ts` | Code | Compares stored synopsis fields with a fresh derivation |
| `runtime/cli/validation/evidence-marker-audit.ts` | Code | Audits and repairs malformed evidence markers, run by hand |
| `runtime/cli/tests/continuity-freshness.vitest.ts` | Test | Continuity timestamp warning behavior |
| `runtime/tests/continuity-freshness.vitest.ts` | Test | Completion claim, enforce and opt-in behavior |
| `runtime/cli/tests/evidence-state-fingerprint.vitest.ts` | Test | Verified row and Watch Set behavior |
| `runtime/cli/tests/generated-metadata-drift.vitest.ts` | Test | Synopsis drift behavior |
| `runtime/cli/tests/evidence-marker-audit.vitest.ts` | Test | Bracket-depth audit behavior |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/strict-validation-addons-continuity-freshness-and-evidence-markers.md` | Playbook | Scenario that names this feature |

### Related

- [Research metadata backfill](features--repair-and-upgrade.md#research-metadata-backfill) - Creates the `description.json` and `graph-metadata.json` files that the metadata rules check
