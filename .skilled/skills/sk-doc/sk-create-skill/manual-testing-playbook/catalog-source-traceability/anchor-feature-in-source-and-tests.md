---
title: "FCR-003 -- Anchor a feature in source and tests"
description: "This scenario validates source traceability for FCR-003. Every feature has a real code row and a test or playbook row, or the line `No test.`, in its Source table."
version: 1.0.2.0
---

# FCR-003 -- Anchor a feature in source and tests

This document captures the operator contract for source-backed catalog claims.

## 1. OVERVIEW

This scenario validates source traceability for `FCR-003`. It focuses on the Source table of a feature in a detail file.

### Why This Matters

A feature section is useful because a reviewer can follow its claim to a real source file and a real test or validation surface. Vague anchors make the catalog look complete while leaving its claims unauditable.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `FCR-003` and confirm the anchors.

- Objective: attach a feature to the real files behind it
- Realistic user request: `Add this shipped capability to the catalog and show me where the code and tests prove it.`
- Prompt: `Document this shipped feature in the catalog. Add a Source table with real stable paths for the code and the tests in its detail file section. Do not use placeholders.`
- Expected execution process: the snippet template and current target files are read, the feature is described from the caller perspective, the Source table uses `File | Type | Role`, then each path is checked.
- Expected signals: the table names stable existing files, and each Test or Playbook row names one file. The feature behavior is current-state prose. Placeholder rows are not used when implementation exists.
- Desired user-visible outcome: a catalog section that a reviewer can verify without guessing.
- Pass/fail: PASS if the code and test rows are real and typed correctly. FAIL if paths are vague, missing or fabricated.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Document this shipped feature in the catalog. Add a Source table with real stable paths for the code and the tests in its detail file section. Do not use placeholders.`

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| FCR-003 | Anchor a feature in source and tests | Name the real code and test | `Document this shipped feature in the catalog. Add a Source table with real stable paths for the code and the tests in its detail file section. Do not use placeholders.` | 1. `agent: Read references/catalog/catalog-workflow.md sections 2 and 4 and assets/catalog/feature-catalog-snippet-template.md` -> 2. `agent: Fill the Source table for the supplied feature` -> 3. `agent: Check that every cited path exists and that each Type is an allowed one` -> 4. `bash: python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py --package sk-doc` | Step 1 identifies the allowed types. Step 2 fills stable paths. Step 3 confirms path existence and type values. Step 4 reports the package result and exit status | Exact prompt, template, filled table, path checks, package validator output and exit status | PASS if the feature has real code rows and a real test row or the line `No test.`. FAIL if the table is missing, a path is invented or a type is not an allowed one | 1. Recheck each path from the repository root. 2. Compare the types with the snippet template. 3. Remove any measurement snapshot or placeholder |

### Commands

1. `agent: Read references/catalog/catalog-workflow.md sections 2 and 4 and assets/catalog/feature-catalog-snippet-template.md`
2. `agent: Fill the Source table for the supplied feature`
3. `agent: Check that every cited path exists and that each Type is an allowed one`
4. `bash: python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py --package sk-doc`

### Expected

The Source table uses `File | Type | Role`. Paths exist and the types come from the template. The feature section describes shipped behavior and does not rely on placeholders or guessed files.

### Evidence

Capture the prompt, template path, the Source table, path checks and package-validator output and exit status.

### Pass / Fail

- **Pass**: the feature has real code rows and a real test row or the line `No test.`, all with an allowed type.
- **Fail**: a path is fabricated, a type is invented or the feature has neither a test row nor the line `No test.`.

### Failure Triage

1. Check the source path from the repository root.
2. Check the Type values against the template.
3. If no implementation exists, state that current reality instead of inventing a row.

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
| [`references/catalog/catalog-workflow.md`](../../references/catalog/catalog-workflow.md) | Feature source and validation requirements |
| [`assets/catalog/feature-catalog-snippet-template.md`](../../assets/catalog/feature-catalog-snippet-template.md) | Allowed types and detail file scaffold |
| [`scripts/validate_catalog_package.py`](../../scripts/validate_catalog_package.py) | Source path and validation taxonomy checks |

---

## 5. SOURCE METADATA

- Group: SOURCE TRACEABILITY
- Playbook ID: FCR-003
- Canonical root source: [`manual-testing-playbook.md`](../manual-testing-playbook.md)
- Feature file path: `catalog-source-traceability/anchor-feature-in-source-and-tests.md`
