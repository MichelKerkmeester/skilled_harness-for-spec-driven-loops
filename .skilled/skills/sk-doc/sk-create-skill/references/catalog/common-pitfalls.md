---
title: Feature Catalog Common Pitfalls
description: Defects in feature catalogs that the checks do not see or that come back often, each with its cause and repair.
trigger_phrases:
  - "feature catalog pitfalls"
  - "feature catalog common mistakes"
  - "feature catalog roadmap drift"
  - "feature catalog source anchors"
  - "template versus reference split"
importance_tier: normal
contextType: implementation
version: 1.0.8.0
---

# Feature Catalog Common Pitfalls

A catalog can pass every check and still mislead its reader. Open this when you write or review one and the checks have nothing left to say.

---

## 1. OVERVIEW

### Purpose

Each entry names a defect, why it hurts a reader and how to repair it. The contract itself stands in [the catalog workflow](catalog-workflow.md).

### When to Use

While you write a catalog, and again when you review one that passes its checks.

---

## 2. WHAT A CHECK DOES NOT SEE

### The opening repeats the index in other words

**Why it hurts:** the reader opens the detail file and learns nothing new.

**Repair:** say when someone reaches for the feature. "Use this for your daily task list" helps, "Lists the tasks due today" stands in the index already.

### A test that does not test the feature

**Why it hurts:** a row with a file that exists passes the check, so a wrong scenario looks like proof.

**Repair:** open the scenario or test. Name it only when it fails once the feature breaks. Write `No test.` when there is none.

### The catalog as a roadmap

**Why it hurts:** one sentence about the future makes every other sentence doubtful.

**Repair:** describe what the source does today, or drop the feature. Name a switch as a switch when a feature ships behind one.

### The code described in place of the behavior

**Why it hurts:** the reader wants to know what happens, not which function calls which.

**Repair:** write what the caller sees. The file and its role stand in the Source table.

### A limit hidden between the bullets

**Why it hurts:** someone relies on the feature for a case it refuses.

**Repair:** move each exception, refusal and gap to `Limits`.

### Test steps in the catalog

**Why it hurts:** the steps then live in two places and drift apart.

**Repair:** keep steps and expected results in the playbook and name the scenario in the Source table.

### A sentence that only insiders understand

**Why it hurts:** the index is the first page someone sees.

**Repair:** write what the feature does for the user. Move internal names to the detail file.

---

## 3. WHAT COMES BACK OFTEN

### One fact in two places

The sentence stands in the index only and the rest stands in the detail file only. `Notes` in the index repeats nothing from a detail file.

### A renamed heading

Playbooks, guides and specs link to feature headings. Change a heading only together with every link to it, and run `check-markdown-links.cjs`.

### A file that grows past 40,000 bytes

Split it by subject into `features--<subject>.md` files and point each index row at the right file.

### Trigger phrases for one feature only

The frontmatter of a detail file covers all its features. Start with each heading, then add other words and tool names:

```yaml
trigger_phrases:
  - "skill recommendation"     # the heading
  - "which skill handles this" # other words
  - "advisor_recommend"        # the tool name
```

---

## 4. RELATED RESOURCES

- [Catalog workflow](catalog-workflow.md)
- [Worked example](examples.md)
- [Index template](../../assets/catalog/feature-catalog-template.md)
- [Detail file template](../../assets/catalog/feature-catalog-snippet-template.md)
