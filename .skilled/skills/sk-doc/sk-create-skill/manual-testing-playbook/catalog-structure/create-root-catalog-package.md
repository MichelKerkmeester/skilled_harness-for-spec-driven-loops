---
title: "FCR-001 -- Create the root catalog package"
description: "This scenario validates root catalog package shape for FCR-001. The index lives at references/feature-catalog/feature-catalog.md and each detail file at references/feature-catalog/features--<subject>.md holds one heading per feature."
version: 1.0.2.0
---

# FCR-001 -- Create the root catalog package

This document captures the operator contract for creating a feature-catalog package.

## 1. OVERVIEW

This scenario validates root catalog package shape for `FCR-001`. It focuses on the index and its detail files in `references/feature-catalog/`.

### Why This Matters

The catalog separates orientation from proof. The root file lists current capabilities by category. The detail files carry behavior and source anchors. A flat README or a root-only list cannot provide the same stable navigation.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `FCR-001` and confirm the expected package shape.

- Objective: create a index and linked detail files
- Realistic user request: `Build a feature catalog for this skill. Group the shipped capabilities and give each one a source-backed detail section.`
- Prompt: `Create a feature catalog for this skill. Start with the index at references/feature-catalog/feature-catalog.md, define descriptive categories and put each feature detail in a detail file at references/feature-catalog/features--<subject>.md.`
- Expected execution process: the catalog workflow reference and templates are read, the target surface is inspected, categories and slugs are stabilized, the root is authored first with a category table and one feature table per category, then the detail files are created with one H2 per feature matching the index row text.
- Expected signals: the package contains `references/feature-catalog/feature-catalog.md` as root and `references/feature-catalog/features--<subject>.md` files as detail homes. The root has a category table and one feature table per category, with one link and one short sentence per row. Each detail file has frontmatter with trigger phrases for all its features and one H2 per feature. Each detail file stays within 40,000 bytes.
- Desired user-visible outcome: a navigable current-state catalog with the index and detail files in `references/feature-catalog/`.
- Pass/fail: PASS if the canonical shape and index row fields are present. FAIL if the root is a roadmap, a detail file name has a numeric prefix or an index row has no linked heading anchor.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Create a feature catalog for this skill. Start with the index at references/feature-catalog/feature-catalog.md, define descriptive categories and put each feature detail in a detail file at references/feature-catalog/features--<subject>.md.`

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| FCR-001 | Create the root catalog package | Build the canonical index and detail file package shape | `Create a feature catalog for this skill. Start with the index at references/feature-catalog/feature-catalog.md, define descriptive categories and put each feature detail in a detail file at references/feature-catalog/features--<subject>.md.` | 1. `agent: Read references/catalog/catalog-workflow.md sections 2 and 3 and both catalog templates` -> 2. `agent: State the root file, detail file and heading naming rules` -> 3. `agent: Inspect the drafted index rows and linked detail file headings` -> 4. `bash: python3 .skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py .skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook` | Step 1 identifies the canonical shape. Step 2 names bare kebab-case detail files and heading slugs. Step 3 finds one heading anchor per index row. Step 4 passes the new-content naming guard with exit status 0 | Exact prompt, workflow reference and template paths, naming rules, root-to-heading inventory and guard output and exit status | PASS if the root and detail files follow the canonical shape. FAIL if an entry lacks a heading anchor or a path uses a numeric prefix or underscore | 1. Compare root links with detail file headings on disk. 2. Check detail file names and heading slugs. 3. Keep display order in the index |

### Commands

1. `agent: Read references/catalog/catalog-workflow.md sections 2 and 3 and both catalog templates`
2. `agent: State the root file, detail file and heading naming rules`
3. `agent: Inspect the drafted index rows and linked detail file headings`
4. `bash: python3 .skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py .skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook`

### Expected

The canonical root is `references/feature-catalog/feature-catalog.md`. Detail files live at `references/feature-catalog/features--<subject>.md` with descriptive kebab-case names and no numeric prefixes. The root uses a category table and one feature table per category. Every index row links to `features--<subject>.md#<feature-slug>`. Each detail file has one H2 per feature matching the index row text and stays within 40,000 bytes.

### Evidence

Capture the prompt, workflow reference and template paths, naming rule, root links and detail file heading inventory and guard output and exit status.

### Pass / Fail

- **Pass**: root and detail files match the templates and every index row has one linked heading anchor.
- **Fail**: the root has an orphan row, a numeric or underscore path or execution-heavy content that belongs in a playbook.

### Failure Triage

1. Read the root template again.
2. Build the root-link to heading-anchor map.
3. Rename only before publication if a slug violates the naming rule.
4. Move execution detail to a manual playbook.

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
| [`references/catalog/catalog-workflow.md`](../../references/catalog/catalog-workflow.md) | Package contract and creation workflow |
| [`assets/catalog/feature-catalog-template.md`](../../assets/catalog/feature-catalog-template.md) | Root index scaffold |
| [`assets/catalog/feature-catalog-snippet-template.md`](../../assets/catalog/feature-catalog-snippet-template.md) | Detail file scaffold |
| [`references/catalog/README.md`](../../references/catalog/README.md) | Reference route map |

---

## 5. SOURCE METADATA

- Group: CATALOG STRUCTURE
- Playbook ID: FCR-001
- Canonical root source: [`manual-testing-playbook.md`](../manual-testing-playbook.md)
- Feature file path: `catalog-structure/create-root-catalog-package.md`
