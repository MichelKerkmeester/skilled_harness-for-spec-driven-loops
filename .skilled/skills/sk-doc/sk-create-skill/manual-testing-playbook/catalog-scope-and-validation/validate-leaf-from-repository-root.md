---
title: "FCR-006 -- Validate a leaf from the repository root"
description: "This scenario validates repository-root validation for FCR-006. The root catalog and each category file are checked with the shared validator and the package validator."
version: 1.0.1.0
---

# FCR-006 -- Validate a leaf from the repository root

This document captures the operator contract for catalog validation commands.

## 1. OVERVIEW

This scenario validates repository-root validation for `FCR-006`. It focuses on the path context needed to detect a category file document type.

### Why This Matters

The shared validator detects the document type from the repository-root-relative path. Running the same file from the wrong directory can miss the category-file-specific table checks. The package validator then covers the cross-file rules that a single-file check cannot see.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `FCR-006` and confirm the validation path.

- Objective: validate the root and a category file with the correct repository-root path context
- Realistic user request: `Run the catalog checks and make sure the category file source tables are included.`
- Prompt: `Validate this feature catalog from the repository root. Run the shared validator on the root and a category file, then run the package validator for cross-file parity and source-path checks.`
- Expected execution process: the validation workflow is read, the root and category file commands are run from the repository root and the package validator checks bijection, source paths and validation taxonomy.
- Expected signals: root validation uses the `references/feature-catalog/feature-catalog.md` path with `--type feature_catalog`. Category file validation uses the full `references/feature-catalog/<category>.md` path and is detected as `feature_catalog` by path. Package validation reports its package result.
- Desired user-visible outcome: structural and cross-file checks that exercise the category file contract.
- Pass/fail: PASS if all commands use repository-root paths and pass. FAIL if the category file is validated from a context that misses its document type or if package parity is skipped.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Validate this feature catalog from the repository root. Run the shared validator on the root and a category file, then run the package validator for cross-file parity and source-path checks.`

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| FCR-006 | Validate a leaf from the repository root | Run root, category file and package checks with the correct path context | `Validate this feature catalog from the repository root. Run the shared validator on the root and a category file, then run the package validator for cross-file parity and source-path checks.` | 1. `agent: Read references/catalog/catalog-workflow.md section 6 and references/catalog/README.md` -> 2. `bash: python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py --type feature_catalog .skilled/skills/sk-doc/references/feature-catalog/feature-catalog.md` -> 3. `bash: python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/sk-doc/references/feature-catalog/validation-and-routing.md` -> 4. `bash: python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py --package sk-doc` | Step 1 names root, category file and package checks. Step 2 runs the root check with the feature_catalog type. Step 3 runs the category file check with the repository-root-relative path and path-based detection. Step 4 checks cross-file rules and returns its result and exit status | Exact prompt, source sections, three command transcripts with exit statuses and package result | PASS if the root, category file and package commands all run from the repository root and pass. FAIL if a check is skipped or run against the wrong path context | 1. Confirm the working directory. 2. Re-run the category file with its full path. 3. Run the package validator after single-file checks |

### Commands

1. `agent: Read references/catalog/catalog-workflow.md section 6 and references/catalog/README.md`
2. `bash: python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py --type feature_catalog .skilled/skills/sk-doc/references/feature-catalog/feature-catalog.md`
3. `bash: python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/sk-doc/references/feature-catalog/validation-and-routing.md`
4. `bash: python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py --package sk-doc`

### Expected

The root command validates the package root at `references/feature-catalog/feature-catalog.md` with the `feature_catalog` type. The category file command uses the repository-root-relative path so the category file document type and its Validation And Tests table are detected by path. The package validator checks cross-file parity, source paths and taxonomy.

### Evidence

Capture the prompt, validation guidance, all three command outputs and exit statuses and the package result.

### Pass / Fail

- **Pass**: root, category file and package checks run from the repository root and pass.
- **Fail**: the category file check uses an incomplete path, package validation is omitted or any required check fails.

### Failure Triage

1. Confirm the working directory is the repository root.
2. Re-run the root and category file commands with full paths.
3. Run the package validator to expose cross-file defects.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [`manual-testing-playbook.md`](../manual-testing-playbook.md) | Root policy and scenario index |
| No feature-catalog entry | This mode has no catalog package for this scenario |

### Implementation And Test Anchors

| File | Role |
|---|---|
| [`references/catalog/catalog-workflow.md`](../../references/catalog/catalog-workflow.md) | Validation workflow and path context |
| [`references/catalog/README.md`](../../references/catalog/README.md) | Reference route map |
| [`scripts/validate_catalog_package.py`](../../scripts/validate_catalog_package.py) | Cross-file package validator |

---

## 5. SOURCE METADATA

- Group: SCOPE AND VALIDATION
- Playbook ID: FCR-006
- Canonical root source: [`manual-testing-playbook.md`](../manual-testing-playbook.md)
- Feature file path: `catalog-scope-and-validation/validate-leaf-from-repository-root.md`
