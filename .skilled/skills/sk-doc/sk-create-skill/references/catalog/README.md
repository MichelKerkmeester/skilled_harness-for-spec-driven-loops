---
title: Feature Catalog Creation References
description: "Map of the catalog references in sk-create-skill: the workflow, a worked example and the defects a check does not see."
trigger_phrases:
  - "feature catalog references"
  - "feature catalog reference map"
  - "feature catalog overflow guidance"
  - "feature catalog examples and pitfalls"
  - "create feature catalog reference index"
importance_tier: normal
contextType: implementation
version: 1.0.6.0
---

# Feature Catalog References

Map of the references for the `sk-create-skill-catalog` mode of `sk-create-skill`. The contract stands in [the catalog workflow](catalog-workflow.md). Read that first and open the others when you need them.

---

## 1. OVERVIEW

A catalog has an index, `feature-catalog.md`, and one or more detail files. One detail file is named `features.md`. Several are named `features--<subject>.md`. All stand in `references/feature-catalog/`, or in `feature-catalog/` for an app.

---

## 2. REFERENCE MAP

| Question | Reference |
| --- | --- |
| Which files, which parts, which steps and which rules? | [Catalog workflow](catalog-workflow.md) |
| What does a good index and a good feature look like? | [Worked example](examples.md) |
| The checks pass, but does the catalog help a reader? | [Common pitfalls](common-pitfalls.md) |

---

## 3. RELATED RESOURCES

### Templates

- [Index template](../../assets/catalog/feature-catalog-template.md)
- [Detail file template](../../assets/catalog/feature-catalog-snippet-template.md)

### Shared sk-doc backbone

- [quick-reference.md](../../../shared/references/quick-reference.md) - condensed commands and file locations
- [validation.md](../../../shared/references/validation.md) - quality scoring and validation workflows
- [frontmatter-versioning.md](../../../sk-create-frontmatter/references/frontmatter-versioning.md) - 4-part version field rules

### Companion modes

- [create-manual-testing-playbook references](../../../sk-create-manual-testing-playbook/references/README.md) - the validation-package side of the catalog/playbook boundary
- [workflows.md](../../../sk-create-quality-control/references/workflows.md) - create-quality-control execution modes
