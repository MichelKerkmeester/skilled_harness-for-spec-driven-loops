---
title: Feature Catalog Creation - Templates and Standards
description: Templates for creating feature-catalog inventories with a root index, category files, folded entries, current frontmatter conventions, and pinned feature files.
trigger_phrases:
  - "feature catalog template"
  - "root catalog scaffold"
  - "capability inventory template"
  - "feature catalog category file"
  - "root catalog index"
importance_tier: normal
contextType: general
version: 1.0.6.0
---

# Feature Catalog Creation - Templates and Standards

Templates for creating feature catalogs that combine a top-level capability index with detail in category files, folded root entries, or pinned feature files.

> **Need the scaffold?** Jump to [§4 Root Catalog Scaffold](#4-root-catalog-scaffold) or to [feature-catalog-snippet-template.md](./feature-catalog-snippet-template.md) for the category file scaffold.

---

## 1. OVERVIEW

### Purpose

Feature catalogs provide a canonical inventory of what a system does today. They organize live capabilities by category, keep short feature summaries and one link in the root index, and carry implementation and test anchors in one detail home per feature.

### Usage

- When a skill needs a canonical inventory of what the system does today
- When live capabilities must be organized by category with stable feature links
- When each entry needs source anchors and validation anchors

**Key Characteristics**:

- **Inventory-first**: The root index is the system-level directory and short summary surface.
- **Category files by default**: Each category stores its feature details in `references/feature-catalog/features--<category>.md`, beside the root index. When one file holds every detail section, its name is `features.md`.
- **Folded entries when small**: A one-feature category may sit in the root when the root stays within 40,000 bytes and the skill does not route catalog files through a leaf manifest.
- **Pinned files by path rule**: `references/feature-catalog/features--<category>-<feature>.md` is a category file that holds one feature, for files a router or export rule names by path. A catalog still in the old `feature-catalog/` folder keeps `feature-catalog/<category>/<feature>.md` until it is converted.
- **Current-reality focused**: The root and detail files describe shipped behavior, not speculative roadmaps unless clearly marked.
- **One home per fact**: The short description lives in the root only. Trigger phrases for all features of a category live in the category file frontmatter.
- **Packet-history free**: Catalogs cite current source files and validation anchors, not spec or phase packet numbers.
- **Roster-derived**: Structural counts and inventories are derived from links and source tables. Do not publish dated measurement snapshots in catalog prose.

**Location Convention**: `{SKILL_PATH}/references/`

Canonical layout:

```text
<package>/references/
├── feature-catalog.md                             # Root index: H2 category, H3 feature summary and one link
├── features--category-name.md               # Default detail home: one H2 per feature
├── features--another-category-topic.md      # Optional split file for a big category
└── features--category-name-feature-name.md  # Pinned feature file only when a path rule names it
```

A catalog still in the old `feature-catalog/` folder keeps its one-file-per-feature layout until it is deliberately converted. Do not convert it during an update. New catalogs use the `references/` location above, other files in `references/` are not catalog files, and one package never has both.

---

## 2. WHEN TO CREATE FEATURE CATALOGS

| Create a catalog when | Keep simpler when |
|---|---|
| Surface area is too large for a flat README to be trustworthy | System has only a handful of features |
| You need a stable, reviewable list of current capabilities | An existing README or install guide already gives an accurate full inventory |
| Operators, reviewers, or agents need one place to map features to implementation and test anchors | The system is too early or volatile for a maintained catalog to be worth the overhead |
| Manual playbooks, install guides, or specs need a canonical feature reference to link back to | |

---

## 3. CATEGORY AND DETAIL HOME DESIGN

Each feature detail lives in exactly one of three homes.

| Home | Path | Use when |
|---|---|---|
| Category file | `references/feature-catalog/features--<category>.md` | Default. The root links to `features--<category>.md#<feature-slug>`. A big category may use several `features--<category>-<topic>.md` files |
| Folded in the root | Detail directly under the root H3 entry, no link to a detail file | The category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest |
| Pinned feature file | `references/feature-catalog/features--<category>-<feature>.md` | A router or export rule names its path. A category file that holds one feature |

Category and path rules:

- Category file names use descriptive kebab-case names such as `features--category-name.md` with no numeric prefix.
- Pinned feature files use kebab-case names such as `features--category-name-feature-name.md` with no numeric prefix.
- Merge small categories into one file until it holds about 20,000 to 40,000 bytes, and name the file after what it holds.
- One category file stays at or below 40,000 bytes. Split a big category into `features--<category>-<topic>.md` files.
- Display order is owned by the root catalog index, not the folder name or file name.
- Published slugs and pinned paths should remain stable unless the feature is intentionally renamed with a migration.
- A heading slug follows GitHub heading slugs: lower case, drop everything except letters, digits, spaces, hyphens, and underscores, then turn spaces into hyphens. A repeated slug in one file gets `-1`, `-2`, and so on. Ignore headings inside code fences.

The default category file scaffold lives in [feature-catalog-snippet-template.md](./feature-catalog-snippet-template.md). Pinned feature files keep today's per-feature layout unchanged.

---

## 4. ROOT CATALOG SCAFFOLD

Copy this scaffold to create `{SKILL_PATH}/references/feature-catalog/feature-catalog.md`. Each entry links to `features--{CATEGORY}.md#{feature-slug}`. For a split category, use `features--{CATEGORY}-{TOPIC}.md#{feature-slug}`.

```markdown
---
title: "{SYSTEM_NAME}: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the {SYSTEM_NAME} system."
trigger_phrases:
  - "{system name}"
  - "{primary capability phrase}"
  - "feature catalog"
importance_tier: normal
contextType: general
last_updated: "{YYYY-MM-DD}"
version: 1.0.0.0
---

# {SYSTEM_NAME}: Feature Catalog

## OVERVIEW

This document is the current feature inventory for the `{SYSTEM_SLUG}` system. The root index groups features by category and gives each feature a short summary and one link to its detail section.

---

## {CAT1_HEADING}

### {FEATURE_NAME_1}

{SHORT_DESCRIPTION_1}

See [features--{CATEGORY}.md#{feature-slug}](features--{CATEGORY}.md#{feature-slug}).

### {FEATURE_NAME_2}

{SHORT_DESCRIPTION_2}

See [features--{CATEGORY}.md#{feature-slug}](features--{CATEGORY}.md#{feature-slug}).

---

## {CAT2_HEADING}

### {FEATURE_NAME_3}

{SHORT_DESCRIPTION_3}

See [features--{CATEGORY}.md#{feature-slug}](features--{CATEGORY}.md#{feature-slug}).
```

For a folded entry, keep the detail directly under the root H3 and remove the detail link. The hidden marker is an `Implementation` heading one level below that H3:

```markdown
### {FEATURE_NAME}

{OVERVIEW_TEXT}

#### How It Works

{BEHAVIOR_DESCRIPTION}

#### Implementation

| File | Layer | Role |
|---|---|---|
| `{IMPLEMENTATION_FILE}` | {Handler\|Shared\|Script} | {ROLE} |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `{TEST_FILE}` | {TEST_TYPE} | {TEST_ROLE} |

#### Related

- [{NEIGHBORING_FEATURE}](features--{CATEGORY}.md#{neighboring-feature-slug})
```

Fold only when the category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest.

---

## 5. CATEGORY FILE AND PINNED FEATURE FILES

Category files are the default detail home. Copy the category file scaffold from [feature-catalog-snippet-template.md](./feature-catalog-snippet-template.md). It carries the category frontmatter, one H1, an optional intro, and one H2 per feature with the unnumbered section shape.

A pinned feature file lives at `references/feature-catalog/features--{CATEGORY}-{FEATURE}.md`. It is a category file that holds one feature, so it carries the category frontmatter, one H1, and a single H2 with the unnumbered section shape. Create one only when a router or export rule names its path. A catalog still in the old `feature-catalog/` folder keeps its per-feature files at `feature-catalog/{CATEGORY}/{FEATURE}.md` with the numbered sections until it is converted.

---

## 6. AUTHORING NOTES

- Add frontmatter to the root index, each category file, and each pinned feature file.
- Put trigger phrases for all features of a category in the category file frontmatter. Include each feature's exact heading from the root index plus alternates.
- Keep the short feature description in the root only. Do not repeat it in the category file.
- One home per fact. A feature detail lives in a category file, a folded root section, or a pinned feature file, never more than one.
- The root H3 text must equal the category file H2 text for the same feature.
- Inside a feature section whose heading has level L, put the overview directly under that heading, then level L+1 `How It Works`, level L+1 `Implementation`, level L+1 `Validation And Tests` when tests exist, and level L+1 `Related` when useful. Do not number these sections.
- Do not add per-feature frontmatter or a `SOURCE METADATA` section inside a category file.
- Add sub-headings from level L+2 inside `How It Works` when the section needs navigation anchors.
- Use the canonical Validation And Tests Type values documented in [feature-catalog-snippet-template.md](./feature-catalog-snippet-template.md) §4. Do not invent new Type values.
- Keep each category file within 40,000 bytes. Split big categories into `features--<category>-<topic>.md` files.
- To read a feature cheaply, search for its heading in the category file and read that section, not the whole file.
- Preserve stable paths and anchors once other docs start linking to them.
- Do not add a Table of Contents.
- Do not write packet-history references such as "added in packet 033" or "Phase 017 update". Rewrite them as current behavior plus a source file, test, or reference-doc link.
- In update mode, follow the layout already present. When a catalog still uses one file per feature, keep its pinned layout.

---

## 7. CHECKLIST

Before publishing a feature catalog, verify:

```markdown
Structure:
- [ ] `feature-catalog.md` exists with frontmatter, H1, and short intro
- [ ] Each category file stands in `references/feature-catalog/` as `features--<category>.md` or `features--<category>-<topic>.md`
- [ ] Each category file is at most 40,000 bytes
- [ ] Root H2 headings are categories and root H3 headings are feature entries with a short summary and one link
- [ ] Folded entries have detail under the root H3, no detail link, and an Implementation heading one level below the H3
- [ ] Pinned feature files exist only for path rules or an existing pinned layout
- [ ] Category files have frontmatter with title, description, trigger_phrases for all features, and version
- [ ] Each category file has one H1, optional intro, and one H2 per feature equal to the root H3 text
- [ ] Category feature sections are unnumbered with no SOURCE METADATA and no per-feature frontmatter

Content:
- [ ] Each feature entry has overview text directly under its heading
- [ ] Each feature section has How It Works, Implementation, Validation And Tests when tests exist, and optional Related
- [ ] The short description lives in the root only
- [ ] Trigger phrases for all features of a category live in the category file frontmatter
- [ ] Implementation and validation tables use real, stable paths and canonical Type values
- [ ] Current reality text describes shipped behavior honestly
- [ ] No measured counts or dated snapshots in prose

Validation:
- [ ] Root and category files pass `validate_document.py`
- [ ] Root links resolve to existing category files and heading anchors
- [ ] `check-markdown-links.cjs` reports 0 broken
- [ ] Other docs link to the root catalog rather than duplicating the inventory
```

---

## 8. RELATED RESOURCES

- [feature-catalog-snippet-template.md](./feature-catalog-snippet-template.md) - Category file scaffold, frontmatter contract, and authoring notes
- [manual-testing-playbook-template.md](../../../sk-create-manual-testing-playbook/assets/manual-testing-playbook-template.md) - Parallel pattern for manual validation packages
- [frontmatter-templates.md](../../../sk-create-frontmatter/assets/frontmatter-templates.md) - Frontmatter conventions
