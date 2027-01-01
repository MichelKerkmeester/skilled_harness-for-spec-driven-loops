---
title: Feature Catalog Creation Workflow
description: The complete workflow for authoring a canonical feature catalog with a root index, category files, folded entries, pinned files and auditable source anchors.
trigger_phrases:
  - "feature catalog workflow"
  - "feature inventory creation"
  - "catalog package authoring"
  - "root catalog creation"
  - "category file authoring"
  - "feature catalog validation"
importance_tier: normal
contextType: implementation
version: 1.0.16.0
---

# Feature Catalog Creation Workflow

This reference is the catalog workflow of the `sk-create-skill` mode `sk-create-skill-catalog`. It authors canonical current-state catalogs rooted at `references/feature-catalog/feature-catalog.md` in the package.

Feature catalogs are the canonical inventory for what a system does today. They organize capabilities by category, summarize each feature in the root index, and keep implementation and test anchors in one detail home per feature.

Core principle: the root index owns the short descriptions and navigation. Each feature detail lives in exactly one home: a category file by default, the root when folded, or a pinned feature file when a path rule names it.

A new catalog always stands in its own subfolder, `references/feature-catalog/`. The root index is `references/feature-catalog/feature-catalog.md`, a category file is `references/feature-catalog/features--<category>.md`, and a pinned feature file is `references/feature-catalog/features--<category>-<feature>.md`. When one file holds every detail section, its name is `features.md`. The package has no other file names, so the folder listing shows at once what each file is. No catalog file stands in `references/` itself. A catalog still in the old `feature-catalog/` folder keeps its one-file-per-feature layout until it is converted, and one package never has both.

An app is not a skill and has no `references/` folder. Its catalog keeps a `feature-catalog/` folder with the same flat files: `feature-catalog.md` and `features--<category>.md` or a single `features.md`, without subfolders. Convert an old one with `consolidate_catalog.py <app folder> --keep-folder --write`.

This workflow owns `/create:feature-catalog`, its `references/catalog/` set (indexed by `references/catalog/README.md`), and `assets/catalog/`. It consumes shared sk-doc validation and writing standards from `../../../shared/`.

---

## 1. OVERVIEW

### Purpose

This reference is the complete catalog authoring workflow: when to build a catalog, the three detail homes, the package contract, the creation steps, content rules, validation and the ALWAYS, NEVER and ESCALATE rules.

### When to Use

Use this workflow when the request involves:

- Creating a canonical feature inventory for a skill, system, MCP surface, CLI surface, or documentation family.
- Splitting a large feature surface into a root index plus category files.
- Documenting shipped behavior with source-file anchors, validation anchors, and stable feature slugs.
- Creating or updating `references/feature-catalog/feature-catalog.md`.
- Creating category files such as `references/feature-catalog/features--retrieval.md`.
- Folding a one-feature category into the root index when it qualifies.
- Linking manual testing playbooks, README summaries, or operator docs back to a stable feature reference.

Keyword triggers: `feature catalog`, `feature inventory`, `catalog package`, `per-feature files`, `source anchors`, `root catalog`, `capability inventory`, `capabilities`, `/create:feature-catalog`.

### When Not to Use

Use another `sk-doc` mode when:

- The system has only a small feature list that fits accurately in a README.
- The user needs manual validation scenarios. Use `create-manual-testing-playbook`.
- The user needs a README. Use `create-readme`.
- The user needs a changelog, benchmark package, command, agent, skill, or flowchart. Use `create-changelog`, `create-benchmark`, `create-command`, `create-agent`, `create-skill`, or `create-flowchart`.
- The requested catalog would describe planned behavior rather than current shipped behavior.
- The task is only document quality review of an existing catalog. Use `create-quality-control`.

---

## 2. PACKAGE CONTRACT

### Three Detail Homes

Every feature detail lives in exactly one of three homes:

| Home | Path | Use when |
|---|---|---|
| Category file | `references/feature-catalog/features--<category>.md` | Default. The root links to `features--<category>.md#<feature-slug>`. A big category may use several files named `features--<category>-<topic>.md` |
| Folded in the root | Section under the root H3 entry, with no link to a detail file | The category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest |
| Pinned feature file | `references/feature-catalog/features--<category>-<feature>.md` | A router or export rule names the path. A category file that holds one feature. A catalog still in the old `feature-catalog/` folder keeps `feature-catalog/<category>/<feature>.md` until it is converted |

Canonical shape:

```text
<package>/references/feature-catalog/
├── feature-catalog.md             # root index, H2 category, H3 feature summary and one link
├── features--category-name.md               # default detail home, one H2 per feature
├── features--another-category-topic.md      # optional split file for a big category
└── features--category-name-feature-name.md  # pinned feature file, only for a path rule
```

### Root Index

- Canonical path is `references/feature-catalog/feature-catalog.md`. Compare root names case-insensitively.
- Frontmatter carries `title`, `description`, `trigger_phrases`, `importance_tier`, `contextType`, and `version`.
- One H1, then a short intro under an `OVERVIEW` H2.
- Every later H2 is a category heading.
- H3 is a feature entry with its short summary and one link to `features--<category>.md#<feature-slug>` or `features--<category>-<topic>.md#<feature-slug>`.
- A folded entry keeps its detail directly under the same H3 and has no link to a detail file. It is recognised by an `Implementation` heading one level below that H3.
- An entry with no feature behind it, such as a backend note, holds its text in the root and says `No category file holds this entry.`
- The root owns each feature short description. Do not repeat it in the category file.

### Feature Section Shape

Inside a feature section whose own heading has level L (2 in a category file, 3 in the root):

- Overview text directly under the heading.
- Level L+1 `How It Works`, with its own sub-headings from L+2 on.
- Level L+1 `Implementation` with a `| File | Layer | Role |` table.
- Level L+1 `Validation And Tests` with a `| File | Type | Role |` table, when tests exist.
- Level L+1 `Related`, optional.

Do not use numbered sections. Do not add a `SOURCE METADATA` section. Do not add per-feature frontmatter inside a category file.

### Slugs and Size

- A heading slug follows GitHub heading slugs: lower case, drop everything except letters, digits, spaces, hyphens, and underscores, then turn spaces into hyphens. A repeated slug in one file gets `-1`, `-2`, and so on. Ignore headings inside code fences.
- Merge small categories into one file until it holds about 20,000 to 40,000 bytes, and name the file after what it holds. The root index keeps its own H2 for each category.
- When one file holds every detail section, its name is `features.md`. As soon as a second detail file comes, rename it to `features--<category>.md`. `validate_catalog_package.py` refuses any other name.
- A category file is at most 40,000 bytes. Split a big category into `features--<category>-<topic>.md` files and link each root entry to the file that holds its anchor.
- Category file and category names use descriptive kebab-case with no numeric prefix. Pinned feature files keep the historical kebab-case path rules.

### Category File

- Frontmatter carries `title`, `description`, `trigger_phrases`, `importance_tier`, `contextType`, and `version`.
- The `trigger_phrases` list holds the phrases for every feature in that file.
- One H1 and an optional intro, then one H2 per feature in the file.
- Each H2 text equals the root H3 text of the same feature.
- No numbered sections, no `SOURCE METADATA` section, and no per-feature frontmatter.

### Pinned Feature File

- Path is `references/feature-catalog/features--<category>-<feature>.md`. It is a category file that holds one feature, so it takes the category file shape with a single H2 whose text equals the root H3 text.
- Create one only when a router or export rule names its path. A catalog still in the old `feature-catalog/` folder keeps its per-feature files at `feature-catalog/<category>/<feature>.md` with today's numbered layout until it is converted. In update mode, keep that layout.

### Reading Cheaply

A category file can be large. To read one feature, search for its heading in the category file and read that section. Do not load the whole file. Example: `rg -n '^## Feature heading' references/feature-catalog/category.md`.

### Required Resources

- `../../assets/catalog/feature-catalog-template.md` for the root index scaffold.
- `../../assets/catalog/feature-catalog-snippet-template.md` for the default category file scaffold.
- `../../../shared/references/quick-reference.md` and `../../../shared/references/validation.md` before delivery.
- `../../../sk-create-frontmatter/references/frontmatter-versioning.md` when checking frontmatter version fields.
- `README.md` to route the reference overflow. Open [`examples.md`](examples.md) and [`common-pitfalls.md`](common-pitfalls.md) only for depth beyond this workflow.

---

## 3. CREATION WORKFLOW

Follow this workflow in order.

1. Read the target system docs, source files, command surfaces, MCP tool lists, tests, and existing docs before drafting.
2. Decide whether a catalog is warranted. Use a README summary instead when the feature surface is small, complete, stable, or too volatile for a maintained catalog.
3. Choose the detail home for each feature. Default to a category file. Fold only when the category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest. Pin only when a router or export rule names the path.
4. Decide the category taxonomy before writing prose. Stabilize category names, feature names, and slugs before polishing descriptions.
5. Create `references/feature-catalog/feature-catalog.md` from `../../assets/catalog/feature-catalog-template.md`.
6. Create one category file per category or split file from `../../assets/catalog/feature-catalog-snippet-template.md`.
7. Write each root H3 feature entry with its short summary and one link to `features--<category>.md#<feature-slug>`. For a folded entry, put the detail under the H3 instead and add no link.
8. Fill each feature section with overview text directly under its heading, `How It Works`, `Implementation`, `Validation And Tests` when tests exist, and optional `Related`.
9. Keep one home per fact. The short description lives in the root only. Trigger phrases for all features of a category live in the category file frontmatter.
10. Keep each category file within 40,000 bytes. Split a big category into `features--<category>-<topic>.md`.
11. In update mode, follow the layout already in the catalog. If it still uses one feature file per feature, keep that pinned layout and do not convert it during the update.
12. Validate the root index, each category file, and any pinned feature file (see §5).
13. Run the link and heading check. Review source-anchor accuracy, slug stability, and current-state wording.

Authoring order matters:

- Stabilize names and slugs before polishing prose.
- Finish root taxonomy before expanding feature detail.
- Use implementation and test anchors to justify every feature summary.

---

## 4. CONTENT RULES

- Describe behavior that exists now. If a rollout or compatibility layer is documented, label it explicitly.
- Describe behavior from the caller or operator perspective, not the implementation perspective.
- Use plain prose for short `How It Works` sections. Add sub-headings one level below `How It Works` when the section needs navigation anchors. Common names are `Core Behavior`, `Quality Gates`, `Configuration`, `Edge Cases`, and `Async & Safety`.
- Give every feature claim implementation and, where tests exist, validation anchors with real paths.
- Keep implementation tables to `| File | Layer | Role |` and validation tables to `| File | Type | Role |`.
- Use canonical Validation And Tests Type values from `../../assets/catalog/feature-catalog-snippet-template.md`. Do not invent new values.
- Keep root summaries short. Root entries keep only the short summary and one link, unless the entry is folded detail.
- Do not freeze measured counts or dated snapshots in catalog prose. Derive structural rosters from links and source tables.
- Keep manual execution scenario matrices in playbooks, not catalogs.

### Playbook Boundary

| Document | Primary Question |
|---|---|
| Feature catalog | What does the system do today? |
| Manual testing playbook | How do we validate that behavior manually? |

Playbooks should link back to the matching catalog entry when one exists. Catalogs link out for execution detail rather than repeating it.

---

## 5. VALIDATION

Run these checks from the repository root.

```bash
# Root index
python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog/feature-catalog.md
python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py <target-skill>/references/feature-catalog/feature-catalog.md

# Each category file
python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog/features--<category>.md

# Pinned feature files, when present
python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog/features--<category>-<feature>.md

# Markdown links and catalog headings
node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs

# Package-level checks
python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py --package <package-id>
```

The naming guard applies to a new-content staging root that contains only the newly authored catalog package, never an ancestor with shipped catalogs:

```bash
python3 .skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py <new-content-staging-root>
```

### Package Validator

`../../scripts/validate_catalog_package.py` is the package-level enforcement surface. Discovery is presence-based: a package below `.skilled/skills/` is found by its root index, `references/feature-catalog/feature-catalog.md` in a converted package or the `feature-catalog/` folder of an unconverted one, keyed by its path relative to that root. Run the validator and read its output for the current package roster, discovery counts, and staged verdicts. Do not copy those counts into docs.

The validator compares root filenames and root-link targets case-insensitively. Use `--report-only` for advisory output. `--strict` is an alias for the default fail-closed run.

The enforced roster is:

- root and leaf bijection and discovery coverage
- source path existence and Validation And Tests taxonomy
- sk-doc workflow-mode parity
- phantom root-row detection and repo-relative prose-path checking
- root-H3-to-leaf-title parity and normalized description parity
- packet-history metadata rejection
- dark-vs-shipped labeling
- volatile measurement-snapshot rejection

### Validator Boundary

- `validate_document.py` checks single-file structure and the Validation And Tests table taxonomy.
- `check-markdown-links.cjs` checks markdown links and catalog headings, including root links to category files and their heading anchors.
- `validate_catalog_package.py` checks cross-file package rules such as root/leaf bijection, source paths, parity, and snapshot rejection.
- Source-anchor accuracy, stable published slugs, and current-state wording still need review by hand.

---

## 6. RULES

### ALWAYS

1. Use `../../assets/catalog/feature-catalog-template.md` for the root index and `../../assets/catalog/feature-catalog-snippet-template.md` for category files.
2. Preserve the canonical root path `references/feature-catalog/feature-catalog.md`.
3. Use category files as the default detail home. Fold only a one-feature category that meets all three fold conditions. Pin a feature file only when a path rule names it or an update preserves an existing pinned layout.
4. Match each category file H2 text to its root H3 text.
5. Link each root feature entry to `features--<category>.md#<feature-slug>` or its split file, unless the entry is folded.
6. Put trigger phrases for all features of a category in the category file frontmatter.
7. Keep the short description in the root only.
8. Keep each category file within 40,000 bytes.
9. Keep feature sections unnumbered and free of `SOURCE METADATA` and per-feature frontmatter inside a category file.
10. Include implementation anchors and validation anchors where tests exist.
11. Describe current shipped behavior from the caller or operator perspective.
12. Run the validators and the link and heading check before delivery.
13. In update mode, follow the layout already present in the catalog.
14. Put a new catalog in `references/feature-catalog/`. A catalog still in the old `feature-catalog/` folder keeps its layout until it is converted.

### NEVER

1. Never add a packet-local `graph-metadata.json`.
2. Never use a feature catalog as a roadmap unless future-state material is explicitly labeled.
3. Never put a feature detail in two homes.
4. Never leave a root entry linked to a missing category file or missing heading anchor.
5. Never add numbered sections, `SOURCE METADATA`, or per-feature frontmatter inside a category file.
6. Never duplicate the root short description in the category file.
7. Never leave a category file without trigger phrases for all of its features.
8. Never exceed 40,000 bytes in a category file.
9. Never convert a one-file-per-feature catalog during an update.
10. Never cite mutable packet numbers where current source paths, commands, or feature names belong.
11. Never use numeric prefixes on category names or pinned feature filenames.
12. Never use underscores in catalog path segments.
13. Never put manual execution scenario matrices in the catalog.

### ESCALATE IF

1. The category taxonomy is unclear after reading the target system.
2. Source anchors cannot be found for a claimed feature.
3. The requested catalog mixes shipped behavior with planned behavior.
4. Existing docs conflict about feature names or current reality.
5. Validation fails and the safe fix is not obvious.
6. Published category names, feature headings, or slugs would need to change without a deliberate migration.

---

## 7. COMMON MISTAKES

| Mistake | Why It Breaks | Correct Fix |
|---|---|---|
| Putting every feature in its own file by default | Adds file sprawl and fragments related features | Use a category file and keep pinned files only for path rules |
| Folding a multi-feature category or exceeding the root limit | Breaks the layout contract and bloats the root | Keep detail in category files and fold only when all fold conditions hold |
| Copying the short description into the category file | The same fact has two homes and drifts | Keep the short description in the root only and add detail in the category overview |
| Root H3 text differs from the category H2 text | Heading parity and anchor links break | Copy the exact feature heading text into both places |
| Numbered sections or `SOURCE METADATA` in a category file | Breaks the new section shape | Use the unnumbered section headings from the category scaffold |
| Trigger phrases missing from category frontmatter | Features are invisible to routing searches | List phrases for every feature in the category file frontmatter |
| Category file over 40,000 bytes | Violates the size limit and slows reads | Split into `features--<category>-<topic>.md` files |
| Reading a whole category file for one feature | Wastes context on unrelated features | Search for the feature heading and read that section |
| Treating the catalog like a roadmap | Readers cannot trust current-state claims | Keep speculative material out or label it explicitly |
| Unstable renaming of feature headings or slugs | Breaks links from playbooks and other docs | Keep published slugs stable unless there is a deliberate migration |
| Missing source anchors | Catalog claims become hard to audit | Add implementation and validation tables with real paths |
| Writing execution-heavy scenario detail in the catalog | Blurs the boundary with playbooks | Keep execution matrices in playbooks |

---

## 8. SUCCESS CRITERIA

The catalog package is complete when:

- The root index exists at `references/feature-catalog/feature-catalog.md` and was built from the template.
- The root uses H2 category headings and H3 feature entries with short summaries and one link, or folded detail with no detail link.
- Every feature detail lives in exactly one home: a category file by default, folded in the root only when qualified, or a pinned feature file only when a path rule or existing layout requires it.
- Each category file carries frontmatter with `title`, `description`, `trigger_phrases` for all its features, `importance_tier`, `contextType`, and a four-part `version`, stays within 40,000 bytes, and has one H2 per feature matching the root H3 text.
- Category feature sections use overview text directly under the heading, then unnumbered `How It Works`, `Implementation`, `Validation And Tests` when tests exist, and optional `Related`.
- Source anchors and validation anchors are real and stable. Prose describes shipped behavior from the caller or operator perspective.
- Shared validation passed on the root and each category file. The link and heading check reports 0 broken. In update mode the existing layout was preserved.

---

## 9. RELATED RESOURCES

Load the resources below only for overflow depth, worked examples, or schema checks beyond the inline workflow.

- `README.md` - route map for the catalog reference set.
- `examples.md` - annotated walkthrough of the new layout and its three detail homes.
- `common-pitfalls.md` - deep-dive pitfalls with worked fixes and the template-versus-reference split.
- `../../assets/catalog/feature-catalog-template.md` - root index scaffold.
- `../../assets/catalog/feature-catalog-snippet-template.md` - category file scaffold.
- `../../../shared/references/quick-reference.md` - condensed commands and file locations.
- `../../../shared/references/validation.md` - shared validation and quality-scoring workflow.
- `../../../sk-create-frontmatter/references/frontmatter-versioning.md` - four-part version field rules.
