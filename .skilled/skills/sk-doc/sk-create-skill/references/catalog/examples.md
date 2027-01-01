---
title: Feature Catalog Examples - New Layout Walkthrough
description: Annotated walkthrough of the root index, category file, folded root entry, and pinned feature file shapes in the current feature catalog layout.
trigger_phrases:
  - "feature catalog example"
  - "feature catalog walkthrough"
  - "category file example"
  - "root catalog anatomy"
  - "worked feature catalog"
importance_tier: normal
contextType: implementation
version: 1.0.10.0
---

# Feature Catalog Examples - New Layout Walkthrough

A section-by-section reading of the current feature catalog layout so a new catalog can be modeled on a proven shape instead of the abstract contract alone.

---

## 1. OVERVIEW

### Purpose

The workflow in [`catalog-workflow.md`](catalog-workflow.md) states the contract. This reference shows a worked instance of its content model. Every path below is illustrative and shows the shape a catalog in the new layout should take.

### When to Use

Read this alongside the two scaffolds in `../../assets/catalog/`. The root index scaffold is `../../assets/catalog/feature-catalog-template.md`. The category file scaffold is `../../assets/catalog/feature-catalog-snippet-template.md`. The templates give you the empty shape. This walkthrough shows the shape filled in well.

---

## 2. THE DEFAULT SHAPE

```text
<package>/references/feature-catalog/
├── feature-catalog.md          # root index: H2 category, H3 feature summary and one link
├── features--command-surface.md          # category file: one H2 per feature
├── features--daemon-and-freshness.md     # category file: one H2 per feature
└── features--hooks-and-plugin-topic.md   # optional split file for a big category
```

The root index is the only navigation surface. It owns each feature short description and one link to the detail section in a category file. Category files stand beside it in `references/feature-catalog/`, and a package is found by that folder. Each category file holds the detailed sections for all features of one category, or of several small ones. When one file holds every detail section, its name is `features.md`. A big category may split across several `features--<category>-<topic>.md` files, each at most 40,000 bytes. A catalog still in the old `feature-catalog/` folder keeps its one-file-per-feature layout until it is converted.

A feature detail lives in exactly one of three homes:

| Home | Shape | Use when |
|---|---|---|
| Category file | `references/feature-catalog/features--<category>.md` with one H2 per feature | Default |
| Folded root entry | Detail under the root H3 with no detail link | One-feature category that keeps the root within 40,000 bytes and has no leaf manifest route |
| Pinned feature file | `references/feature-catalog/features--<category>-<feature>.md`, a category file that holds one feature | A router or export rule names the path. A catalog still in the old folder keeps `feature-catalog/<category>/<feature>.md` until it is converted |

---

## 3. ROOT INDEX ANATOMY

The root `references/feature-catalog/feature-catalog.md` opens with frontmatter carrying `title`, `description`, `trigger_phrases`, `importance_tier`, `contextType`, a quoted `last_updated`, and a four-part `version`, then an H1 and an `OVERVIEW` section naming what the system does today:

```markdown
# Skill Advisor: Feature Catalog

## OVERVIEW

This document is the current feature inventory for the skill advisor. The
package source of truth is `.skilled/skills/system-skilled-advisor/runtime/`.
The root gives each feature a short summary and one link to its detail section.
```

After that it uses one H2 per category and one H3 per feature:

```markdown
## Command Surface

### `advisor_recommend` command

Native recommendation command for any runtime caller.

See [features--command-surface.md#advisor_recommend-command](features--command-surface.md#advisor_recommend-command).

### `advisor_status` command

Status command that reports freshness and runtime health.

See [features--command-surface.md#advisor_status-command](features--command-surface.md#advisor_status-command).
```

Note what the root does not do. It does not carry implementation tables, long behavior prose, trigger phrase lists per feature, or scenario matrices. It keeps one short description per feature and one link. Those short descriptions live in the root only and are not repeated in the category file.

---

## 4. CATEGORY FILE ANATOMY

The category file `features--command-surface.md` is the default detail home for every command feature. Its frontmatter carries the trigger phrases for all features in the category:

```yaml
---
title: "Command Surface"
description: "Command-line surfaces and compatibility entrypoints for the skill advisor."
trigger_phrases:
  - "advisor_recommend command"
  - "native recommendation tool"
  - "advisor_recommend"
  - "advisor_status command"
  - "advisor status and freshness"
importance_tier: normal
contextType: general
version: 1.0.0.0
---
```

After the H1 and optional intro, the file has one H2 per feature. The H2 text must equal the root H3 text, character for character. The overview text sits directly under the H2 with no `Overview` sub-heading:

```markdown
# Command Surface

## `advisor_recommend` command

Exposes the native scoring pipeline to any runtime caller through the CLI front door, with prompt-safe attribution and lifecycle-aware redirects.

### How It Works

The handler validates the request, compiles the route, and returns a stable
response envelope.

#### Compiled-Routing Enrichment

When compiled routing is active the response includes the compiled route and
its source. When the flag is off or the hub is ineligible, the fields are absent.

### Implementation

| File | Layer | Role |
|---|---|---|
| `runtime/handlers/recommend.ts` | Handler | Request validation and response envelope |
| `runtime/routing/compiled.ts` | Shared | Compiled route enrichment |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/handlers/recommend.vitest.ts` | Vitest | Handler behavior and response fields |
| `manual-testing-playbook.md` | Manual playbook | Operator scenarios for absent fields |

### Related

- [`advisor_status` command](#advisor_status-command)
```

Observe the heading levels. The feature heading has level L=2, so `How It Works`, `Implementation`, `Validation And Tests`, and `Related` are H3. Sub-headings inside `How It Works` start at H4. Sections are not numbered. There is no `SOURCE METADATA` section and no per-feature frontmatter inside the category file.

Omit `Validation And Tests` when the feature has no tests. Omit `Related` when there is nothing useful to link.

### Reading Cheaply

Do not load the whole category file to answer a question about one feature. Search for the heading and read that section:

```bash
rg -n '^## `advisor_status` command' references/feature-catalog/features--command-surface.md
```

Then read only the section that follows that heading.

### Heading Slugs

A root link points to a GitHub heading slug in the category file. The slug is lower case, drops everything except letters, digits, spaces, hyphens, and underscores, and turns spaces into hyphens. The heading `` `advisor_recommend` command `` becomes `advisor_recommend-command`. A repeated slug in one file gets `-1`, `-2`, and so on. Headings inside code fences are ignored.

---

## 5. FOLDED AND PINNED SHAPES

### Folded Root Entry

A one-feature category may fold its detail into the root when the root stays within 40,000 bytes and the skill does not route catalog files through a leaf manifest. The root H3 entry holds the detail directly and has no link to a detail file. The marker is an `Implementation` heading one level below that H3:

```markdown
### Single Route Table

One shared route table resolves every workflow mode in this skill.

#### How It Works

The table maps each workflow mode to one packet entrypoint.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `runtime/route-table.json` | Shared | Mode to packet mapping |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/route-table.test.ts` | Node test | Mapping coverage |
```

In the root, L=3, so the section headings are H4 and sub-headings inside `How It Works` start at H5.

### Pinned Feature File

A pinned feature file lives at `references/feature-catalog/features--<category>-<feature>.md`. It is a category file that holds one feature, so it takes the shape of section 4 with a single H2 whose text equals the root H3 text. Create one only when a router or export rule names its path. A catalog still in the old `feature-catalog/` folder keeps its per-feature files at `feature-catalog/<category>/<feature>.md` with the numbered layout until it is deliberately converted.

```markdown
---
title: "Named route"
description: "One line on the feature."
trigger_phrases:
  - "named route"
  - "route path rule"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# Routing

## Named route

Overview text for the one feature this file holds.

### How It Works

...

### Implementation

| File | Layer | Role |
|---|---|---|
| `runtime/named-route.ts` | Handler | Path-named route |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/named-route.vitest.ts` | Vitest | Route coverage |
```

---

## 6. PATTERNS TO REUSE

- Make the category file the default detail home. Split a big category into `features--<category>-<topic>.md` files under 40,000 bytes.
- Keep the root a short index. Each H3 entry carries a short summary and one link, unless the entry is folded detail.
- Match each category file H2 text to its root H3 text exactly. Link the root to `features--<category>.md#<slug>`.
- Keep one home per fact. The short description lives in the root only. Trigger phrases for all features of a category live in the category file frontmatter.
- Use unnumbered sections: overview directly under the feature heading, then `How It Works`, `Implementation`, `Validation And Tests` when tests exist, and optional `Related`. Sub-headings start one level deeper.
- Name the tool in the feature heading whenever the feature maps to one.
- Make category file `trigger_phrases` lead with each feature heading, then alternates and tool names. Each phrase needs two or more tokens so it is useful to lexical search.
- Say when a field or behavior is absent, not only when it fires.
- Read one feature by searching for its heading in the category file and reading that section, not the whole file.
- Reference real, stable source and test paths. The point of the detail home is that its claims are auditable.

---

## 7. RELATED RESOURCES

- [catalog-workflow.md](catalog-workflow.md) - root index, category file, folded entry, and pinned file rules this example illustrates
- [common-pitfalls.md](common-pitfalls.md) - the defects this example avoids, with fixes
- [../../assets/catalog/feature-catalog-template.md](../../assets/catalog/feature-catalog-template.md) - the empty root index shape and the folded entry shape
- [../../assets/catalog/feature-catalog-snippet-template.md](../../assets/catalog/feature-catalog-snippet-template.md) - the empty category file shape
