---
title: Feature Catalog Creation Workflow
description: The complete workflow for a feature catalog, from the index with its tables to the detail files with one section shape per feature.
trigger_phrases:
  - "feature catalog workflow"
  - "feature inventory creation"
  - "catalog package authoring"
  - "root catalog creation"
  - "category file authoring"
  - "feature catalog validation"
importance_tier: normal
contextType: implementation
version: 1.0.19.0
---

# Feature Catalog Creation Workflow

This reference is the catalog workflow of the `sk-create-skill` mode `sk-create-skill-catalog`. It owns `/create:feature-catalog`, the references in this folder and the templates in `assets/catalog/`.

A feature catalog says what a system does today. The index names every feature in tables. A detail file says what each feature is for, how it works, where it stops and which files and tests stand behind it.

---

## 1. OVERVIEW

### Purpose

This is the full contract: when to build a catalog, which files it has, how to write it, how to check it and which rules hold.

### When to Use

Use this workflow when the request involves:

- Creating a canonical feature inventory for a skill, system, MCP surface, CLI surface, or documentation family.
- Splitting a large feature surface into an index and detail files.
- Documenting shipped behavior with source-file anchors, validation anchors, and stable feature slugs.
- Creating or updating `references/feature-catalog/feature-catalog.md`.
- Creating detail files such as `references/feature-catalog/features--retrieval.md`.
- Giving an older catalog the current layout.
- Linking manual testing playbooks, README summaries, or operator docs back to a stable feature reference.

Keyword triggers: `feature catalog`, `feature inventory`, `catalog package`, `per-feature files`, `source anchors`, `root catalog`, `capability inventory`, `capabilities`, `/create:feature-catalog`.

### When Not to Use

Use another `sk-doc` mode when:

- The system has only a small feature list that fits accurately in a README.
- The user needs manual validation scenarios. Use `create-manual-testing-playbook`.
- The user needs a README. Use `create-readme`.
- The user needs a changelog, benchmark package, command, agent, skill, or flowchart. Use `create-changelog`, the benchmark mode of `sk-create-manual-testing-playbook`, `create-command`, `create-agent`, `create-skill`, or `create-flowchart`.
- The requested catalog would describe planned behavior rather than current shipped behavior.
- The task is only document quality review of an existing catalog. Use `create-quality-control`.

---

## 2. PACKAGE CONTRACT

### Files

```text
<package>/references/feature-catalog/
├── feature-catalog.md        # the index
├── features.md               # the only detail file, or
└── features--<subject>.md    # one of several detail files
```

- The folder holds no other files and no folders, and no catalog file stands in `references/` itself.
- One detail file is named `features.md`. When a second one comes, each gets the name `features--<subject>.md`.
- A subject is in kebab-case, says what the file holds and has no number in front.
- Merge small categories until a file holds about 20,000 to 40,000 bytes. A file is never larger than 40,000 bytes.
- When a router or an export rule names the path of one feature, that feature may have a `features--<subject>.md` of its own.
- An app is not a skill and has no `references/` folder. Its catalog stands in `feature-catalog/` at the root of the app, with the same files.

### Index

- H1, then `## Overview` with two sentences on the system and a table of `Category`, `Features` and `Details`.
- One H2 per category in normal case, with one table of `Feature` and `What it does`.
- The name in a row links to the section in the detail file. A feature that another document explains may link to that document.
- The sentence in a row has at most 160 characters and no link.
- `## Notes` at the end is optional. It holds what is true for the whole system and stands in no detail file.

### Detail file

- One frontmatter block. `trigger_phrases` covers every feature in the file.
- H1, then a line with a link to the index and a link to every feature in the file.
- One H2 per feature with the same text as the index row, and a horizontal rule before it.

Each feature has these parts in this order:

| Part | Content |
|---|---|
| Opening | What someone uses the feature for, and one real command or call under **Example:** when there is one |
| `### How it works` | Short bullets with one fact each |
| `### Limits` | Exceptions, refusals and gaps. Left out when there are none |
| `### Source` | One table of `File`, `Type` and `Role`, with the line `No test.` when no test covers the feature |
| `### Related` | Links that help the reader. Left out when none do |

Types are `Code`, `Config`, `Document`, `Test`, `Playbook`, `Fixture` and `Benchmark`.

### One home per fact

The sentence on a feature stands in the index only. Everything else about it stands in its detail file only. Every feature has a detail section, also when its category holds one feature.

### Slugs

A link goes to the GitHub slug of a heading: lower case, only letters, digits, spaces, hyphens and underscores stay, then each space becomes a hyphen. A second heading with the same slug gets `-1`. Headings inside code fences do not count.

### Reading one feature

A detail file can be large. Search for the heading and read that section only:

```bash
rg -n '^## Filter today' references/feature-catalog/features--tasks.md
```

### Required Resources

- `../../assets/catalog/feature-catalog-template.md` for the index.
- `../../assets/catalog/feature-catalog-snippet-template.md` for a detail file.
- `../../../shared/references/quick-reference.md` and `../../../shared/references/validation.md` before delivery.
- `../../../sk-create-frontmatter/references/frontmatter-versioning.md` for the version field.
- [`examples.md`](examples.md) and [`common-pitfalls.md`](common-pitfalls.md) when this workflow is not enough.

---

## 3. CREATION WORKFLOW

1. Read the docs, source files, commands, tool lists and tests of the system before you write.
2. Decide if a catalog is needed. A README is enough for a handful of features.
3. Fix the categories, the feature names and the detail files first. Names and slugs are hard to change later.
4. Write the index from its template.
5. Write each detail file from its template. Open the source file and the test of a feature before you describe it.
6. Write the sentence in each index row last, when you know what the feature does.
7. Run the checks in section 5 and repair what they report.
8. Read the result once as someone who does not know the system.

### Converting an older catalog

Convert only when that is the task. An update of a catalog keeps the layout it has. One entry point `catalog.py` runs the conversion:

```bash
python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py convert <package-dir>
```

The older script names stay and work as thin calls: `consolidate_catalog.py` makes flat detail files and `catalog_layout.py` gives them the reading layout. Both only report without `--write`. Short sentences, good openings, bullets and the exact test need a reader, and the package validator names each place that still needs one. Before a rewrite by a model, read [`assets/catalog/second-reader-order.md`](../../assets/catalog/second-reader-order.md) and run `catalog.py facts <skill> --against <rev>` to prove no fact was lost.

---

## 4. CONTENT RULES

- Describe what exists now and what the caller sees. Mark a feature that is not built yet in its first bullet.
- Use short sentences and plain words. Explain a term the first time it is needed.
- One fact per bullet. No paragraph or bullet over 90 words.
- Every feature names real code, and each `Test` or `Playbook` row names one file that exists, never a folder.
- Name the subject in a link text, never a file name.
- Write no counts or dated measurements that go stale and no packet numbers.

### Playbook Boundary

| Document | Question |
|---|---|
| Feature catalog | What does the system do today? |
| Manual testing playbook | How do we test that by hand? |

Steps and expected results stay in the playbook. The Source table of a feature links to the scenario, and the playbook links back to the feature.

---

## 5. VALIDATION

Run these from the repository root.

```bash
# The whole package: links, tables, section shape, source paths, types and size
python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py check <package-id>

# Write the computed parts: category table, counts, feature rows, links
python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py sync <package-id> --write

# Each file on its own
python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog/feature-catalog.md

# Links and headings in the repository
node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs

# File names, on a folder that holds only the new catalog
python3 .skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py <new-content-staging-root>
```

The package validator finds each catalog below `.skilled/skills/` by its index. The package id is the path of the package relative to that folder. `--report-only` prints findings without failing. Do not copy its counts into documents.

It checks:

- each index row has one feature section and the other way round, with the same name
- the category table, the feature tables and the length of each sentence
- the link back, the feature list and the parts of each feature
- source paths, types and a test file that exists or `No test.`
- file names, file size and mixed layouts
- paragraphs over 90 words, file names as link text, packet numbers and dated measurements
- the workflow modes of `sk-doc`

No check knows if a sentence is true. Compare each feature with its source by hand.

---

## 6. RULES

### ALWAYS

1. Start from the two templates.
2. Put a new catalog in `references/feature-catalog/`, or in `feature-catalog/` for an app.
3. Give every feature one index row and one section with the same name.
4. Name the code, and the test when there is one.
5. Put trigger phrases for every feature in the frontmatter of its file.
6. Run the checks before delivery.
7. Keep the layout of an existing catalog in an update.

### NEVER

1. Never put the same fact in two places.
2. Never describe plans as if they ship.
3. Never invent a source file, a test or a type.
4. Never put steps of a test in the catalog.
5. Never add numbered headings, a `SOURCE METADATA` part or frontmatter for a single feature.
6. Never rename a published heading without moving every link to it in the same change.
7. Never add a `graph-metadata.json` to the catalog.
8. Never use underscores or numbers in front in a file name.

### ESCALATE IF

1. The categories stay unclear after reading the system.
2. No source file can be found for a feature someone claims.
3. Documents disagree on a name or on what the system does.
4. A check fails and the safe repair is not clear.

---

## 7. SUCCESS CRITERIA

- The package validator passes for the package, and the link check finds no broken link.
- Every feature that ships has a row and a section, and nothing else does.
- A reader who does not know the system understands each row and each opening.
- Each test in a Source table really covers its feature.

---

## 8. RELATED RESOURCES

- `README.md` - map of this folder.
- `examples.md` - a worked index and detail file.
- `common-pitfalls.md` - defects a check does not see, with their repair.
- `../../assets/catalog/feature-catalog-template.md` - the index.
- `../../assets/catalog/feature-catalog-snippet-template.md` - a detail file.
