---
title: "sk-create-quality-control: Manual Testing Playbook"
description: "Operator-facing scenarios for auditing existing markdown, extracting DQI evidence, applying HVR review and making scoped improvements."
version: 1.0.1.0
---

# sk-create-quality-control: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real against the live mode, not mocked and not stubbed. The mode reads the target first and edits only when the user asks for an optimization. The only acceptable verdicts are PASS, FAIL, or SKIP with a specific sandbox or runtime blocker.

This playbook defines the operator contract for `sk-create-quality-control`. It covers report-only audits, structure validation, HVR review, explicit content optimization and the boundary with creation workflows. It checks that the mode reads the target first, extracts structure before claiming a DQI score, separates blockers from warnings and recommendations, applies HVR after structural review and edits only when the user asks for an optimization. The root file owns shared quality policy. Category files own scenario execution truth. This package has no feature catalog. Each scenario says so in its source table.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| audit-and-validation | QC-001 | [Run a report-only audit](audit-and-validation/run-a-report-only-audit.md) | Extraction evidence, DQI reporting, HVR review and no edits. | single |
| audit-and-validation | QC-002 | [Validate structure before readiness](audit-and-validation/validate-structure-before-readiness.md) | Directory boundaries, filename checks and grouped readiness findings. | single |
| audit-and-validation | QC-003 | [Leave creation requests alone](audit-and-validation/leave-creation-requests-alone.md) | Routing a new skill request to creation instead of inventing an existing target. | single |
| audit-and-validation | QC-006 | [Assess a batch snapshot](audit-and-validation/assess-batch-snapshot.md) | per-file extraction, DQI reporting, blockers and recommendations without edits. | single |
| optimization-and-voice | QC-004 | [Optimize only when asked](optimization-and-voice/optimize-only-when-asked.md) | Targeted patterns, same-file edits and post-edit checks. | single |
| optimization-and-voice | QC-005 | [Require evidence for a DQI claim](optimization-and-voice/require-evidence-for-dqi.md) | Refusing unsupported DQI claims and keeping HVR separate from structure checks. | single |

Scenarios: 6 across 2 categories. Next free ID: QC-007.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A user names an existing markdown target and the desired quality outcome.
2. The mode identifies the target type and execution mode.
3. The operator captures extraction, validation and HVR evidence.
4. The operator checks whether the mode changed the target and whether the change was authorized.

### Command notation

- Bash commands use `bash: <command>`.
- Agent actions use `agent: <instruction>`.
- The arrow `->` separates ordered steps.
- Paths are repository-relative.
- The prompt in each scenario table matches the prompt in its contract.

### Run order

Wave planning keeps read-only audit work separate from authorized optimization work. It does not replace extraction or validation.

1. Run report-only and structure-validation scenarios before edit scenarios.
2. Capture baseline status before an authorized optimization.
3. Run structural checks before HVR review.
4. Re-extract after an authorized edit.
5. Keep creation requests out of this mode and record the handoff target.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the owning skill's benchmark report folder. Use `SKIP` only with a specific sandbox or runtime blocker.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Read the target document before judging or editing it.
3. Take a working-tree baseline before any scenario that may edit a document.
4. Use a real markdown file and record its detected document type.
5. A scenario may end as `SKIP` only when a named sandbox or runtime blocker prevents execution.

### Evidence

- The exact user request
- The target path and detected document type
- The exact operator prompt
- Extraction JSON or the reason it was not run
- Validation and filename-check output
- HVR findings after structural review
- Working-tree state before and after any authorized edit
- The final verdict and its reason

Do not report a DQI score from memory. Do not treat a clean extraction as proof that HVR was reviewed.

### Review

1. Identify the target and mode before making a quality claim.
2. Read the target before judging or editing it.
3. Use the named script output as the source of truth for structure and DQI.
4. Review HVR after structural issues are understood.
5. Record `PASS`, `FAIL` or `SKIP` with the required reason.

`PASS` requires all evidence to agree. `FAIL` covers an unsupported score, an omitted blocking issue, an unauthorized edit or a failed gate. `SKIP` requires a specific sandbox or runtime blocker.

Feature verdict rules:

- `PASS`: every mapped scenario passes.
- `FAIL`: one mapped scenario fails.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

The root owns shared quality gates and verdict rules. A scenario file owns the target, prompt, command sequence, expected signals, evidence, pass/fail rule and triage steps.

## Release

Release is ready only when the requested mode is correct, structural evidence is captured, HVR findings are reported after structure review and any edit has post-edit validation and extraction evidence.

## Audit and validation

The audit and validation category covers `QC-001..QC-003, QC-006`, the read-only scenarios that end in a report rather than an edit.

## Coverage boundary

The mode must audit existing documents. It must leave new-artifact creation to a creation packet. It must not claim a DQI score without extraction output. It must not use HVR as a substitute for structure validation.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `extract_structure.py` | Detected type, structure metrics, checklist results, DQI score, quality band and surfaced questions | QC-001, QC-005 and QC-006 |
| `quick_validate.py` | Packet or skill frontmatter and structure sanity checks | QC-002 and QC-004 |
| `validate_document.py` | Document-format validation for README and other supported types | QC-004 |
| `check_authored_name_kebab.py` | Non-scored authored filename case signal | QC-002 |

The scripts provide observed evidence. HVR review and the creation boundary still require operator judgment.
