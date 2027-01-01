---
title: Feature Catalog Index Template
description: Template for the index of a feature catalog, with a category table, one feature table per category and links to the detail files.
trigger_phrases:
  - "feature catalog template"
  - "root catalog scaffold"
  - "capability inventory template"
  - "feature catalog category file"
  - "root catalog index"
importance_tier: normal
contextType: general
version: 1.0.7.0
---

# Feature Catalog Index Template

The index names every feature of a system in tables. A reader finds the feature here and opens its detail file for the rest.

> The scaffold for a detail file is in [the detail file template](./feature-catalog-snippet-template.md).

---

## 1. OVERVIEW

### Purpose

A feature catalog says what a system does today and which files and tests stand behind each feature. Each fact has one home:

| Fact | Home |
|---|---|
| Name and one sentence per feature | The index |
| Use, behavior, limits, files and tests | One detail file |
| A limit or fact about the whole system | `Notes` in the index |

### Usage

Copy the scaffold in section 3, fill it in and delete each optional part you do not need. Write the sentence in each row last.

### Where the files stand

```text
<package>/references/feature-catalog/
├── feature-catalog.md        # the index
├── features.md               # the only detail file, or
└── features--<subject>.md    # one of several detail files
```

There are no other files and no folders in `feature-catalog/`. An app is not a skill, so its catalog stands in `feature-catalog/` at the root of the app. A catalog that still has one file per feature keeps that layout until someone converts it. `consolidate_catalog.py` is the first step and `catalog_layout.py` the second.

---

## 2. WHEN TO CREATE A FEATURE CATALOG

| Create a catalog when | Keep it simpler when |
|---|---|
| A README can no longer name every feature | The system has only a handful of features |
| People or agents need the code and test behind each feature | An existing guide already lists everything correctly |
| Playbooks, guides or specs need one place to link to | The system still changes too much to keep a catalog right |

---

## 3. SCAFFOLD

Copy everything inside the code fence into `feature-catalog.md`.

```markdown
---
title: "{SYSTEM_NAME}: Feature Catalog"
description: "{One line on what the system does and what this catalog covers}"
trigger_phrases:
  - "{system name} feature catalog"
  - "{main capability}"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# {SYSTEM_NAME}: Feature Catalog

## Overview

{What the system does, in two sentences. Who uses it or when.}

| Category | Features | Details |
|---|---|---|
| [{Category one}](#{category-one-slug}) | 2 | [features--{subject}.md](features--{subject}.md) |
| [{Category two}](#{category-two-slug}) | 1 | [features--{other-subject}.md](features--{other-subject}.md) |

---

## {Category one}

{Optional. One or two sentences that hold for the whole category.}

| Feature | What it does |
|---|---|
| [{Feature one}](features--{subject}.md#{feature-one-slug}) | {One sentence of at most 160 characters.} |
| [{Feature two}](features--{subject}.md#{feature-two-slug}) | {One sentence.} |

---

## {Category two}

| Feature | What it does |
|---|---|
| [{Feature three}](features--{other-subject}.md#{feature-three-slug}) | {One sentence.} |

---

## Notes

{Optional. What holds for the whole system and stands in no detail file.}
```

---

## 4. AUTHORING NOTES

- Write headings in normal case, without numbers.
- The Overview has two sentences and the category table. The count and the files in each row must be right.
- Every H2 apart from `Overview` and `Notes` is a category with one table.
- The name in a row is always a link to the section in the detail file. A feature that another document explains may link to that document.
- The sentence says what the feature does in plain words. It has at most 160 characters and no link.
- Put a fact about one feature in its detail file, never in the index as well.
- `Notes` holds only what is true for the whole system. Leave it out when there is nothing.
- No counts in prose, no dated measurements, no packet numbers and no table of contents.
- Keep a heading stable once other documents link to it.

---

## 5. CHECKLIST

Run `validate_catalog_package.py --package <package-id>`. It checks the tables, counts, links, sentence length and the shape of each feature. Check the rest by reading:

```markdown
- [ ] Every feature that ships today has a row, and nothing that does not
- [ ] Someone who does not know the system understands each sentence
- [ ] Each category heading tells what is in it
- [ ] Notes repeat nothing from a detail file
- [ ] Other documents link to this index and do not list the features again
```

---

## 6. RELATED RESOURCES

- [The detail file template](./feature-catalog-snippet-template.md)
- [The playbook template](../../../sk-create-manual-testing-playbook/assets/manual-testing-playbook-template.md), for the scenarios that try each feature
- [Frontmatter templates](../../../sk-create-frontmatter/assets/frontmatter-templates.md)
