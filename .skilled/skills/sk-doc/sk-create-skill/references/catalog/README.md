---
title: Feature Catalog Creation References
description: "Route map for the catalog reference overflow of sk-create-skill: a worked layout walkthrough and a deep-dive pitfalls companion, with the primary workflow in catalog-workflow.md."
trigger_phrases:
  - "feature catalog references"
  - "feature catalog reference map"
  - "feature catalog overflow guidance"
  - "feature catalog examples and pitfalls"
  - "create feature catalog reference index"
importance_tier: normal
contextType: implementation
version: 1.0.5.0
---

# Feature Catalog References

Route map for the catalog reference set of the `sk-create-skill-catalog` mode in `sk-create-skill`. The primary authoring contract lives in [`catalog-workflow.md`](catalog-workflow.md). These references carry only the overflow depth that does not belong inline.

---

## 1. OVERVIEW

[`catalog-workflow.md`](catalog-workflow.md) is the single source of truth for the feature-catalog workflow and rules: when to build a catalog, the three detail homes, the unnumbered section shape, root and category file requirements, the catalog/playbook boundary, and the ALWAYS, NEVER, and ESCALATE rules. Read it first. Load a reference below only when you need the extra depth it names. The workflow is not restated here.

**Core Principle**: Keep the workflow and contract in `catalog-workflow.md`. Keep worked depth, such as a worked example and extended pitfall fixes, in single-concern references.

Two scaffolds live in `../../assets/catalog/` and are the starting point for actual files:

- `feature-catalog-template.md`: root index scaffold, plus its when-to-create table, detail home design, authoring notes, and publishing checklist. It also shows the folded root entry shape.
- `feature-catalog-snippet-template.md`: category file scaffold, the default detail home, plus its frontmatter contract, authoring notes, and checklist.

A new catalog always stands in its own subfolder, `references/feature-catalog/`: the root index at `references/feature-catalog/feature-catalog.md`, category files at `references/feature-catalog/features--<category>.md`, and pinned feature files at `references/feature-catalog/features--<category>-<feature>.md`. When one file holds every detail section, its name is `features.md`. A pinned feature file is a category file that holds one feature. Use it only when a router or export rule names the path. A catalog still in the old `feature-catalog/` folder keeps its per-feature files at `feature-catalog/<category>/<feature>.md` until it is converted.

---

## 2. REFERENCE MAP

Load the file that matches the current task:

| Concern | Reference | Load When |
| --- | --- | --- |
| **The workflow and rules**: when to create, detail homes, package shape, creation workflow, root and category requirements, section shape, playbook boundary, ALWAYS/NEVER/ESCALATE | [catalog-workflow.md](catalog-workflow.md) | Authoring or updating any catalog: this is the primary contract, read it first |
| **A worked example**: root index anatomy, category file anatomy, folded entry, pinned file, reading one feature cheaply, heading slugs | [examples.md](examples.md) | Modeling a new catalog on the current layout, or checking what a good root entry and category section look like |
| **Deep-dive pitfalls**: layout choice, duplicated facts, heading drift, size limit, source anchors, roadmap drift, and the template-versus-reference split | [common-pitfalls.md](common-pitfalls.md) | A catalog drifts toward roadmap, loses source anchors, breaks slugs, or reads as a wall of prose. Also for review of a freshly authored catalog |

---

## 3. RELATED RESOURCES

### Catalog Set

- [catalog-workflow.md](catalog-workflow.md) - the primary feature-catalog workflow and rules contract
- [../../assets/catalog/feature-catalog-template.md](../../assets/catalog/feature-catalog-template.md) - root index scaffold and folded entry shape
- [../../assets/catalog/feature-catalog-snippet-template.md](../../assets/catalog/feature-catalog-snippet-template.md) - category file scaffold

### Shared sk-doc backbone

- [quick-reference.md](../../../shared/references/quick-reference.md) - condensed commands and file locations
- [validation.md](../../../shared/references/validation.md) - quality scoring and validation workflows
- [frontmatter-versioning.md](../../../sk-create-frontmatter/references/frontmatter-versioning.md) - 4-part version field rules

### Companion modes

- [create-manual-testing-playbook references](../../../sk-create-manual-testing-playbook/references/README.md) - the validation-package side of the catalog/playbook boundary
- [workflows.md](../../../sk-create-quality-control/references/workflows.md) - create-quality-control execution modes
