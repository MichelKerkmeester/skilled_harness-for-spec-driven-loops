---
title: "create-feature-catalog"
description: "Author a canonical feature inventory with a root index and source-anchored detail in category files, folded root entries, or path-named pinned files."
trigger_phrases:
  - "feature catalog"
  - "feature inventory"
version: 1.0.7.0
---

# create-feature-catalog

> Turn a shipped feature surface into one navigable root catalog with source-anchored detail in a dedicated home for every feature.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | One trustworthy inventory of a shipped feature surface too large for a README |
| **Invoke with** | `/create:feature-catalog` or the phrases "feature catalog" and "feature inventory" |
| **Works on** | A skill, system, MCP surface, CLI surface or documentation family |
| **Produces** | A root `references/feature-catalog.md` plus category files, folded entries, or pinned feature files with source anchors |

### What It Does

`create-feature-catalog` authors a `feature-catalog` package for a system that has outgrown a README summary. The root index lists features by category in H2 sections. Each H3 feature entry carries a short summary and one link to its detail section in a category file, unless the feature is folded into the root. Category files carry the implementation and validation anchors that let a reviewer trace a claim back to real code and a real test. The canonical entry point is `/create:feature-catalog`.

### Why This Skill Exists

A README can describe a handful of features accurately. Once a system carries thirty, a flat list goes stale and nobody can tell which claim still matches the code. Feature names drift between documents too, so two readers argue about what one capability is called. One canonical inventory with a detail home behind each entry settles the name and the evidence in the same place.

### The Catalog Package

| Artifact | What the skill knows how to operate |
|---|---|
| **Root index** | lists features by category, with a short summary and one link per feature entry |
| **Category files** | the default detail home: `references/feature-catalog-<category>.md`, with frontmatter and one H2 per feature |
| **Folded entries** | detail kept directly under a root H3 for a qualifying one-feature category, with no detail link |
| **Pinned feature files** | `references/feature-catalog-<category>-<feature>.md`, a category file that holds one feature, used only for path rules. A catalog still in the old `feature-catalog/` folder keeps `feature-catalog/<category>/<feature>.md` until it is converted |

---

## 2. QUICK START

**Step 1: Invoke it.**

```text
@markdown /create:feature-catalog <skill-name> create :confirm
```

The command shows its setup dashboard, then runs the workflow. `@markdown` supplies template-first generation and sk-doc validation. The [command router](../../../commands/create/feature-catalog.md) takes `<skill-name> [create|update] [--path <dir>] [:auto|:confirm]`. `:confirm` stops at each checkpoint, while `:auto` runs the same steps without a prompt.

**Step 2: Build the root index and a category file.** Copy the root scaffold from section 4 of `assets/feature-catalog-template.md` to `<target-skill>/references/feature-catalog.md`. Copy the category file scaffold from `assets/feature-catalog-snippet-template.md` to `<target-skill>/references/feature-catalog-<category>.md`. The root uses H2 headings for categories and H3 entries for features. Each linked H3 carries a short summary and a link to `feature-catalog-<category>.md#<feature-slug>`.

**Step 3: Validate the root and one category file.**

```bash
python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog.md
python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog-<category>.md
```

Run both from the repository root. Each prints `✅ VALID` and a `Total issues: 0` line when clean.

**Step 4: Validate the links and the whole package.**

```bash
node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs
python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --package <package-id>
```

The link check reports `0 broken` when markdown links and catalog headings resolve. A clean package run prints `PACKAGE <package-id>: PASS tier=fail violations=0` and ends with `PASS: 0 violations (all enforced catalog checks).`

---

## 3. HOW IT WORKS

Authoring starts with the target system. Read its source files and tests before drafting, because every claim in the catalog needs a real file behind it. The category taxonomy and the feature slugs are settled next. A published slug or pinned path is a link target for playbooks and other documents, so a rename after publication needs a migration that updates every referrer.

The root index comes from the scaffold in section 4 of `assets/feature-catalog-template.md`. It carries frontmatter, one H1, and a short intro. Then it uses one H2 per category and one H3 per feature entry. Each linked entry carries a short summary and one link to `feature-catalog-<category>.md#<feature-slug>`. The root stays an index. Detail belongs in a category file, except a qualifying folded entry.

A new catalog lives in the package `references/` folder with no folder of its own, and a package is found by `references/feature-catalog.md`. Other files in `references/` are not catalog files. A catalog still in the old `feature-catalog/` folder keeps its one-file-per-feature layout until it is converted, and one package never has both.

A feature detail lives in exactly one of three homes. The default is a category file at `references/feature-catalog-<category>.md`, directly in the package references folder. The file has frontmatter, one H1, an optional intro, then one H2 per feature. The H2 text equals the root H3 text. Inside each feature section, the overview text sits directly under the H2, followed by unnumbered `How It Works`, `Implementation`, `Validation And Tests` when tests exist, and optional `Related` headings. A big category may split into `feature-catalog-<category>-<topic>.md` files, each at most 40,000 bytes.

Folding is allowed only when a category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest. A folded entry keeps its detail directly under the root H3 and has no link to a detail file. The marker is an `Implementation` heading one level below that H3. A pinned feature file at `references/feature-catalog-<category>-<feature>.md` is a category file that holds one feature. Use one only when a router or export rule names the path. A catalog still in the old `feature-catalog/` folder keeps its per-feature files at `feature-catalog/<category>/<feature>.md` until it is converted, and an update preserves that layout.

One home per fact keeps the files small and consistent. The short feature description lives in the root only. Trigger phrases for all features of a category live in that category file's frontmatter. To read a feature cheaply, search for its heading in the category file and read that section, not the whole file.

```text
┌──────────────────────────────────────────┐
│ Target feature surface                   │
└─────────────────────┬────────────────────┘
                      │
                      ▼
┌──────────────────────────────────────────┐
│ Read source files and tests              │
└─────────────────────┬────────────────────┘
                      │
                      ▼
┌──────────────────────────────────────────┐
│ Lock categories, feature headings, slugs │
└─────────────────────┬────────────────────┘
                      │
                      ▼
┌──────────────────────────────────────────┐
│ Write the root index from the template   │
└─────────────────────┬────────────────────┘
                      │
                      ▼
┌──────────────────────────────────────────┐
│ Write category files for feature detail  │
└─────────────────────┬────────────────────┘
                      │
                      ▼
┌──────────────────────────────────────────┐
│ Validate files, links, headings, package │
└─────────────────────┬────────────────────┘
                      │
                      ▼
┌──────────────────────────────────────────┐
│ Current-state catalog with linked proof  │
└──────────────────────────────────────────┘
```

### Key Concept: Orientation and Proof

The root index answers what exists and where it lives. A category file answers how a reader knows the claim is true. A root entry with no detail in any home is an unfinished catalog, not a lightweight one.

### Names Are Link Targets

Category names and pinned feature filenames are bare kebab-case slugs with no numeric prefix. Display order lives in the root index, never in a filename. A heading slug is lower case with everything except letters, digits, spaces, hyphens, and underscores dropped, then spaces turned into hyphens. A repeated slug in one file gets `-1`, `-2`, and so on. Once a feature heading, category file, or pinned path is published, it is an interface. Other documents link to it, so a rename needs a deliberate migration that updates every referrer.

---

## 4. INTEGRATION & NAVIGATION

### When To Use This Skill

Build a catalog when the feature surface is too large for a README to keep accurate. Build one when other documents need one stable list of names and links. Reviewers then have one place to check current behavior. Manual playbooks have a fixed list to cross-reference.

Use a README instead when the system holds a handful of features that fit accurately in one document. Skip the catalog when the product changes too fast for a maintained inventory to stay honest.

The boundary with a testing playbook is worth naming. This skill states what exists today. `create-manual-testing-playbook` states how an operator proves that behavior still works. Catalog entries describe behavior and link out for test steps.

### Related Skills

| Skill | Relationship |
|---|---|
| `create-readme` | Owns the capability summary inside a README. Hand off here once that list outgrows the README. |
| `create-manual-testing-playbook` | Owns manual validation scenarios. The catalog states what exists and links to the playbook for execution steps. |
| `create-quality-control` | Audits an existing document. Use it to score a catalog you already have, not to build one. |

---

## 5. TROUBLESHOOTING

| What you see | Why | Fix |
|---|---|---|
| A root link to a category file does not resolve | The file name, path, or heading anchor does not match | Create the category file at the root link path and copy the root H3 text into its H2. Run the link and heading check. |
| `root_leaf_title_mismatch` or `root_leaf_description_mismatch` | The linked detail title or description drifted from its root H3 | Copy the root H3 text into the matching heading and align the description |
| `off_taxonomy_validation_type` | A Validation And Tests Type cell uses a value outside the canonical list | Pick a value from the taxonomy in `assets/feature-catalog-snippet-template.md` |
| A category file exceeds 40,000 bytes | Too many features share one file | Split the category into `feature-catalog-<category>-<topic>.md` files and update the root links |
| A category file uses numbered sections or SOURCE METADATA | Old per-feature scaffolding was copied into the category file | Use the unnumbered category file shape and keep per-feature cards out of category files |
| The validator applies README rules to a category file | The path did not classify as a category file | Run it from the repo root with the full repo-relative path |
| A category name or filename fails the naming guard | The name contains an underscore | Rename it to kebab-case before publication |
| Catalog prose describes planned behavior | Roadmap wording slipped into a current-state document | Drop the claim or label the rollout as a feature-flag surface |

---

## 6. FAQ

**Q: Why not expand the README instead?**

A: A README that holds thirty feature claims with source anchors stops being readable. The catalog keeps orientation in the root and proof in the detail files, so each stays useful at its own size.

**Q: Where should feature detail live?**

A: A category file is the default. Fold a feature into the root only when its category holds one feature, the root stays within 40,000 bytes, and the skill does not route catalog files through a leaf manifest. Create a pinned feature file only when a router or export rule names its path. An update preserves an existing catalog that still uses one file per feature in the old `feature-catalog/` folder.

**Q: Can the catalog describe a planned feature?**

A: Only with an explicit label. A rollout that ships behind a flag can be named as a feature-flag surface. Unlabeled speculation breaks the current-state contract that every other entry depends on.

**Q: Does the validator check that every link and heading resolves?**

A: The package validator checks root links against the files on disk, so a missing file or an orphan fails. `check-markdown-links.cjs` checks markdown links and catalog headings, including root links to category files and their anchors. Source-anchor accuracy and current-state wording still need review by hand.

**Q: Is a catalog worth it for every skill?**

A: No. A small surface fits in a README. A volatile product makes a maintained catalog stale. Build one when the surface is large enough that readers need a stable name and a source anchor for each entry.

---

## 7. VERIFICATION

| Check | How to run it | Pass looks like |
|---|---|---|
| Root index structure | `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <target-skill>/references/feature-catalog.md` | `✅ VALID` and `Total issues: 0` |
| Category file structure and taxonomy | Same command against `<target-skill>/references/feature-catalog-<category>.md` | `✅ VALID` and `Total issues: 0` |
| Pinned feature file structure | Same command against `<target-skill>/references/feature-catalog-<category>-<feature>.md` when pinned files exist | `✅ VALID` and `Total issues: 0` |
| Links and catalog headings | `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` | `0 broken` |
| Package rules | `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --package <package-id>` | `PASS: 0 violations (all enforced catalog checks).` |
| Naming guard | `python3 .skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py <new-content-staging-root>` | `PASS: catalog/playbook content is kebab-case.` |
| Operator scenarios | Run the six scenarios in [`manual-testing-playbook.md`](./manual-testing-playbook/manual-testing-playbook.md) | Each scenario records a `PASS` verdict with its evidence |
| Source anchors | Compare every implementation and validation table path with the file on disk | Each path exists and supports the claim beside it |

---

## 8. RELATED DOCUMENTS

| Document | Purpose |
|---|---|
| [`SKILL.md`](./SKILL.md) | Packet contract, creation workflow, layout rules, and validation |
| [`ROUTER.md`](./ROUTER.md) | Machine router: intent map, resource map and no-match checklist |
| [`references/README.md`](./references/README.md) | Route map for the overflow references |
| [`references/examples.md`](./references/examples.md) | Walkthrough of the current layout and its three detail homes |
| [`references/common-pitfalls.md`](./references/common-pitfalls.md) | Recurring catalog defects with worked fixes |
| [`assets/feature-catalog-template.md`](./assets/feature-catalog-template.md) | Root index scaffold and folded entry shape |
| [`assets/feature-catalog-snippet-template.md`](./assets/feature-catalog-snippet-template.md) | Category file scaffold |
| [`scripts/validate_catalog_package.py`](./scripts/validate_catalog_package.py) | Package validator: bijection, source paths and parity rules |
| [`scripts/README.md`](./scripts/README.md) | Validator usage and its check list |
| [`manual-testing-playbook/manual-testing-playbook.md`](./manual-testing-playbook/manual-testing-playbook.md) | Operator playbook: six scenarios across package shape, source anchors and validation |
