---
title: Feature Catalog Category File Template
description: Template for category files that hold the details of all features in one category in the references/feature-catalog folder.
trigger_phrases:
  - "feature catalog category file"
  - "category file template"
  - "feature catalog snippet"
  - "feature section scaffold"
importance_tier: normal
contextType: general
version: 1.0.5.0
---

# Feature Catalog Category File Template

Category files are the default detail home for feature catalogs. A category file lives beside the root index at `references/feature-catalog/features--{CATEGORY}.md`.

---

## 1. OVERVIEW

### Purpose

Each category file is the canonical home for the detailed current-reality reference of every feature in one category, or in several small ones. The root `feature-catalog.md` keeps the short description and one link per feature. The category file carries the fuller behavior description, implementation tables, validation anchors, and optional related links.

When one file holds every detail section, its name is `features.md`. A big category may use several files named `features--<category>-<topic>.md`. Each file stays within 40,000 bytes and each root entry links to the file that holds its anchor.

### Usage

| Use this template when | Do NOT use this template for |
|---|---|
| Adding the detail for features in a category at `references/feature-catalog/features--<category>.md` | Folding a one-feature category into the root index |
| Splitting a big category into `features--<category>-<topic>.md` files | Replacing the root catalog index |
| A feature needs structured implementation and test references | Pinned feature files at `references/feature-catalog/features--<category>-<feature>.md` |
| A feature maps to a named MCP tool or CLI command | Features not yet shipped (mark as not-yet-implemented in `How It Works` instead) |

A pinned feature file at `references/feature-catalog/features--<category>-<feature>.md` is a category file that holds one feature. Use one only when a router or export rule names its path. A catalog still in the old `feature-catalog/` folder keeps its per-feature files until it is converted, and an update preserves that layout. The root template explains the three detail homes.

---

## 2. FRONTMATTER CONTRACT

Each category file carries one frontmatter block for the whole file. It carries no per-feature frontmatter inside the body.

```yaml
---
title: "{CATEGORY_NAME}"                               # required - category label
description: "{CATEGORY_SUMMARY}"                      # required - one line on the category scope
trigger_phrases:                                        # required - phrases for every feature in this category
  - "{feature one heading}"
  - "{feature one alternate phrase}"
  - "{feature one tool or command name}"
  - "{feature two heading}"
  - "{feature two alternate phrase}"
importance_tier: normal
contextType: general
version: 1.0.0.0
---
```

**Field notes:**

- `trigger_phrases` holds phrases for all features of the category. Lead with each feature's exact heading from the root index, then add natural-language alternates and tool or command names.
- `description` describes the category scope. The short description of each individual feature lives in the root index only.
- `version` is a four-part value. It is the last field in the block.

---

## 3. TEMPLATE SCAFFOLD

Copy everything inside the code fence into `references/feature-catalog/features--{CATEGORY}.md`. The category name must be kebab-case. For a split category use `references/feature-catalog/features--{CATEGORY}-{TOPIC}.md` and keep the file at or below 40,000 bytes.

```markdown
---
title: "{CATEGORY_NAME}"
description: "{CATEGORY_SUMMARY}"
trigger_phrases:
  - "{FEATURE_1_NAME}"
  - "{feature 1 alternate phrase}"
  - "{feature 1 tool or command name}"
  - "{FEATURE_2_NAME}"
  - "{feature 2 alternate phrase}"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# {CATEGORY_NAME}

{OPTIONAL_INTRO}

## {FEATURE_1_NAME}

{OVERVIEW_TEXT_WITHOUT_REPEATING_THE_ROOT_SHORT_DESCRIPTION}

### How It Works

{BEHAVIOR_DESCRIPTION_FROM_THE_CALLER_OR_OPERATOR_PERSPECTIVE}

#### {BEHAVIOR_SUBHEADING}

{Description of a distinct aspect: quality gates, routing logic, configuration, edge cases, or async behavior.}

### Implementation

| File | Layer | Role |
|---|---|---|
| `{IMPLEMENTATION_FILE_1}` | {Handler\|Shared\|Script} | {ROLE_1} |
| `{IMPLEMENTATION_FILE_2}` | {Handler\|Shared\|Script} | {ROLE_2} |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `{TEST_FILE_1}` | {TEST_TYPE} | {TEST_ROLE_1} |
| `{TEST_FILE_2}` | {TEST_TYPE} | {TEST_ROLE_2} |

### Related

- [{FEATURE_2_NAME}](#{feature-2-slug})
- [{RELATED_DOC}]({relative path or ../path})

---

## {FEATURE_2_NAME}

{OVERVIEW_TEXT}

### How It Works

{BEHAVIOR_DESCRIPTION}

### Implementation

| File | Layer | Role |
|---|---|---|
| `{IMPLEMENTATION_FILE_3}` | {Handler\|Shared\|Script} | {ROLE_3} |

### Related

- [{FEATURE_1_NAME}](#{feature-1-slug})
```

A feature section uses the heading level of its own heading as L. In a category file L is 2, so the section headings are H3 and `How It Works` sub-headings start at H4. In a folded root entry L is 3, so the section headings are H4. Omit `Validation And Tests` when the feature has no tests. `Related` is optional.

---

## 4. AUTHORING NOTES

**Frontmatter**

- One block for the whole category file. Do not add frontmatter before individual feature sections.
- Put trigger phrases for every feature of the category in this block.
- Do not copy each feature's short root description into the file. The root index owns it.

**H1 and intro**

- H1 names the category. Use the same label as the category heading where practical.
- The intro is optional and describes the category scope in one or two sentences.

**Feature headings**

- One H2 per feature. The H2 text must equal the root H3 text for that feature, character for character.
- GitHub heading slugs lower case, drop everything except letters, digits, spaces, hyphens, and underscores, then turn spaces into hyphens. A repeated slug in one file gets `-1`, `-2`, and so on. Headings inside code fences are ignored.
- Root links point to `features--<category>.md#<slug>` or `features--<category>-<topic>.md#<slug>`.

**Overview**

- Write the overview text directly under the feature heading. Do not add an `Overview` sub-heading.
- Add detail beyond the root short description. Do not repeat the root sentence verbatim.

**How It Works**

- Describe behavior from the caller or operator perspective, not the implementation.
- When the section needs navigation anchors, add sub-headings one level below `How It Works`. In a category file those are H4 headings such as `#### Core Behavior`, `#### Quality Gates`, `#### Configuration`, `#### Edge Cases`, and `#### Async & Safety`.
- If the feature is not yet implemented, say so clearly here and keep the implementation table stub-only.

**Implementation**

- Use the file column for real, stable paths. Omit transient build output and generated files.
- Layer values: `Handler`, `Shared`, `Script`, `Test`.
- If no implementation files exist yet, add one row: `| - | - | Not yet implemented |`.

**Validation And Tests**

- Include this heading only when tests exist for the feature.
- Type values use the canonical taxonomy: `Automated test`, `Unit`, `Integration`, `Fixture`, `Benchmark`, `Schema`, `Manual playbook`, `Reference`, `Vitest`, `Node test`, `MCP integration test`, `Test harness`.
- Do not invent new Type values.

**Related**

- Optional. Link to neighboring features in the same file with their anchors, or to another document.

**Size and reading cost**

- Keep the category file at or below 40,000 bytes. Split a big category into `features--<category>-<topic>.md` files and update the root links.
- Readers should search for the feature heading in the category file and read that section, not the whole file.
- Do not freeze measured counts or dated census snapshots in prose. Derive structural rosters from links and tables instead.
- Do not cite packet numbers or phase history. Cite current paths and behavior.

---

## 5. CHECKLIST

Before publishing a category file, verify:

```markdown
Structure:
- [ ] The only detail file of the catalog is `references/feature-catalog/features.md`
- [ ] With more detail files, the file is at `references/feature-catalog/features--<category>.md` or a split `references/feature-catalog/features--<category>-<topic>.md` file and is at most 40,000 bytes
- [ ] Frontmatter has title, description, trigger_phrases for all its features, and version
- [ ] One H1 and optional intro, then one H2 per feature
- [ ] Each H2 text equals the matching root H3 text
- [ ] No numbered sections, no SOURCE METADATA, and no per-feature frontmatter
- [ ] Each feature has overview text directly under the heading
- [ ] Each feature has How It Works, Implementation, Validation And Tests when tests exist, and optional Related

Content:
- [ ] Overview adds detail and does not repeat the root short description
- [ ] How It Works describes shipped behavior from the caller or operator perspective
- [ ] Implementation table uses File, Layer, Role with real paths
- [ ] Validation And Tests table uses File, Type, Role with canonical Type values
- [ ] Heading slugs match the anchors used from the root index
- [ ] Root index links to this file with the right heading anchor

Quality:
- [ ] Trigger phrases cover every feature in the category
- [ ] No measured counts or dated snapshots in prose
- [ ] Source and test paths are real and stable
```
