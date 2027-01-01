---
title: Feature Catalog Common Pitfalls
description: Deep-dive on recurring feature-catalog defects in the root index, category files, folded entries, and pinned files, with worked fixes and the template-versus-reference split.
trigger_phrases:
  - "feature catalog pitfalls"
  - "feature catalog common mistakes"
  - "feature catalog roadmap drift"
  - "feature catalog source anchors"
  - "template versus reference split"
importance_tier: normal
contextType: implementation
version: 1.0.5.0
---

# Feature Catalog Common Pitfalls

The deep-dive companion to the Common Mistakes table in [`catalog-workflow.md`](catalog-workflow.md). The table names each defect in one line. This reference expands the load-bearing ones with a worked fix so the failure mode is recognizable during authoring and review.

---

## 1. OVERVIEW

### Purpose

A feature catalog fails quietly. Structure validation passes, links resolve, and the package still misleads readers because the failures are about content trust and layout choice, not only markup. The pitfalls below are the ones that erode that trust. Each entry states the symptom, why it breaks reader trust, and the concrete fix.

### When to Use

- During authoring, to recognize a defect before it reaches review
- During review, when a catalog validates cleanly but still misleads readers
- When a recurring defect needs its worked fix

---

## 2. RECURRING PITFALLS

### Putting every feature in a pinned file by default

**Symptom**: Each feature gets its own pinned file even for a new catalog or a multi-feature category.

**Why it breaks**: Pinned feature files are meant for a router or export rule that names the path. Using them everywhere fragments related behavior and makes the catalog harder to read and maintain.

**Fix**: Put feature detail in a category file at `references/feature-catalog-<category>.md`, the default home. Keep pinned files at `references/feature-catalog-<category>-<feature>.md` only when a router or export rule names the path. An update preserves a catalog still in the old `feature-catalog/` folder.

### Folding when the category does not qualify

**Symptom**: A multi-feature category is folded into the root, or the root grows past 40,000 bytes.

**Why it breaks**: Folding is allowed only when the category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest. Breaking any condition bloats the root and blurs the index.

**Fix**: Move the detail to a category file. Keep the root entry to its short description and one link to `feature-catalog-<category>.md#<feature-slug>`.

### Duplicating facts between root and category file

**Symptom**: The category file repeats the root short description verbatim, or each feature section carries its own trigger phrases.

**Why it breaks**: The same fact now has two homes and drifts. The contract puts each fact in one place.

**Fix**: Keep the short description in the root only. Write the category file overview as additional detail. Put trigger phrases for all features of the category in the category file frontmatter.

### Root H3 and category H2 text drift

**Symptom**: The root H3 says one feature name and the category file H2 says a slightly different one, or the root anchor does not resolve.

**Why it breaks**: Heading parity and the `feature-catalog-<category>.md#<slug>` link depend on exact heading text. A mismatch leaves the root link pointing nowhere or into the wrong section.

**Fix**: Copy the exact root H3 text into the category file H2. Compute the GitHub heading slug from the same text: lower case, drop everything except letters, digits, spaces, hyphens, and underscores, turn spaces into hyphens, and append `-1`, `-2` for repeated slugs in one file. Ignore headings inside code fences. Run `check-markdown-links.cjs`, which checks links and catalog headings.

### Numbered sections, SOURCE METADATA, or per-feature frontmatter in a category file

**Symptom**: A category file uses `## 1. OVERVIEW`, `### 2. SOURCE FILES`, a `SOURCE METADATA` section, or a frontmatter block before each feature.

**Why it breaks**: The category file shape is unnumbered and carries one frontmatter block for the whole file. Old per-feature scaffolding conflicts with it.

**Fix**: Use the category file scaffold. Put the overview directly under the feature H2, then `How It Works`, `Implementation`, `Validation And Tests` when tests exist, and optional `Related`. Remove numbered sections, `SOURCE METADATA`, and per-feature frontmatter.

### Renaming published slugs and paths

**Symptom**: A category file, feature heading, or pinned path changes after other docs link to it.

**Why it breaks**: Playbooks, READMEs, and specs link to catalog paths and anchors. A rename silently breaks those links.

**Fix**: Treat slugs and paths as an API. Stabilize category names, feature headings, and slugs before polishing prose. Keep them fixed after publication. If a rename is required, do it as a deliberate migration that updates every referrer in the same change.

### Category file over 40,000 bytes

**Symptom**: One category file grows with more and more features until it passes the size limit.

**Why it breaks**: The layout caps a category file at 40,000 bytes, and a huge file is expensive to load for one feature.

**Fix**: Split the category into `feature-catalog-<category>-<topic>.md` files directly in the package `references/` folder. Update each root link to the file that holds its anchor.

### Reading a whole category file for one feature

**Symptom**: A reader or agent loads the entire category file to answer a question about one feature.

**Why it breaks**: The category file groups many features. Loading all of it spends context on unrelated sections.

**Fix**: Search for the feature heading in the category file and read that section only. Look at [examples.md](examples.md) for the search pattern.

### Missing source anchors

**Symptom**: A feature section has no `Implementation` table or validation rows, or has vague rows.

**Why it breaks**: The detail home exists so claims are auditable. Without file-level anchors it is prose no reviewer can verify.

**Fix**: Every feature claim gets an implementation table row with `File | Layer | Role`. When tests exist, add `Validation And Tests` with `File | Type | Role`. Point at real, stable paths. If nothing is implemented yet, say so in `How It Works` and leave one stub row instead of fabricating anchors.

### Treating the catalog like a roadmap

**Symptom**: Entries describe planned or in-flight behavior such as "will support" or "coming in the next release".

**Why it breaks**: A catalog's one job is to answer what the system does today. One aspirational claim makes every claim suspect.

**Fix**: Rewrite to current behavior anchored to a source file, or drop it. If a rollout or compatibility layer genuinely ships behind a flag, label it explicitly as a feature-flag surface rather than future work.

### Execution-heavy scenario detail in the catalog

**Symptom**: A catalog entry grows step-by-step "do X, observe Y" validation scenarios.

**Why it breaks**: That is a manual testing playbook's job. Mixing it in blurs the boundary and bloats the inventory the catalog is supposed to keep scannable.

**Fix**: Keep execution matrices in the playbook. In the catalog, describe what the behavior is and link to the playbook for how to validate it. See the catalog/playbook boundary in [catalog-workflow.md](catalog-workflow.md).

### Playbook cross-references drifting from catalog names

**Symptom**: A feature is renamed or re-scoped in the catalog, but the playbook that links to it still uses the old name.

**Why it breaks**: Inventory and validation silently disagree, and a reader following either one lands on stale information.

**Fix**: When a feature name changes, update the catalog entry and every playbook link in the same change. The two documents are a pair and change together.

### Wall of prose in How It Works

**Symptom**: A `How It Works` section runs five or more paragraphs with no sub-headings.

**Why it breaks**: Long unbroken prose has no navigation anchors. Readers cannot scan to the aspect they need and the section becomes write-only.

**Fix**: Break long sections with sub-headings one level below `How It Works`. In a category file those are H4 headings such as `#### Core Behavior`, `#### Configuration`, `#### Edge Cases`, and `#### Async & Safety`. In a folded root entry the feature heading has L=3, so those headings start at H5. Short sections stay plain prose.

### Missing trigger_phrases in category frontmatter

**Symptom**: A category file ships without a `trigger_phrases` list, or lists phrases for only one feature in the category.

**Why it breaks**: The contract puts the trigger phrases for all features of a category in that category file's frontmatter. A missing list hides those features from searches and routing checks.

**Fix**: Add one `trigger_phrases` list covering every feature in the category. Lead with each feature heading from the root index, then add natural-language alternates and tool names:

```yaml
trigger_phrases:
  - "skill recommendation"     # matches the root feature heading
  - "which skill handles this" # natural-language alternate
  - "advisor_recommend"        # tool name
```

---

## 3. TEMPLATE VS REFERENCE SPLIT

The mode ships two kinds of authoring aids. Using the wrong one for the wrong question wastes effort:

- Use the **templates** in `../../assets/catalog/` to scaffold the actual files: the root index shape in `feature-catalog-template.md` and the category file shape in `feature-catalog-snippet-template.md`.
- Use the **references** here and the primary contract in [`catalog-workflow.md`](catalog-workflow.md) to decide what belongs where: which claims live in the root versus the category file, when to fold, when to pin, how to keep slugs stable, and how to keep the package aligned with current standards.

In short, templates answer "what does the file look like?". `catalog-workflow.md` and these references answer "what should it say and why?". Scaffold from the template, then judge the content against the contract.

---

## 4. RELATED RESOURCES

- [catalog-workflow.md](catalog-workflow.md) - the Common Mistakes table this reference expands, and the full rules
- [examples.md](examples.md) - a worked catalog in the new layout that avoids these pitfalls
- [../../assets/catalog/feature-catalog-template.md](../../assets/catalog/feature-catalog-template.md) - root index scaffold and folded entry shape
- [../../assets/catalog/feature-catalog-snippet-template.md](../../assets/catalog/feature-catalog-snippet-template.md) - category file scaffold with its authoring notes
- [create-manual-testing-playbook references](../../../sk-create-manual-testing-playbook/references/README.md) - the playbook side of the catalog/playbook boundary
