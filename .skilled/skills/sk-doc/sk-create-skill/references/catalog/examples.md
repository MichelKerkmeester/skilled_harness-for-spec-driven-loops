---
title: Feature Catalog Worked Example
description: A worked feature catalog index and detail file, with the reason behind each part.
trigger_phrases:
  - "feature catalog example"
  - "feature catalog walkthrough"
  - "category file example"
  - "root catalog anatomy"
  - "worked feature catalog"
importance_tier: normal
contextType: implementation
version: 1.0.11.0
---

# Feature Catalog Worked Example

A small catalog for a command line task tool, filled in the way the templates ask. The names and paths are made up.

---

## 1. OVERVIEW

### Purpose

The templates in `../../assets/catalog/` show the empty shape. This example shows what good text looks like in it.

### When to Use

Before you write your first catalog, or when a feature section does not read well.

### The files

The tool has two detail files:

```text
<package>/references/feature-catalog/
├── feature-catalog.md
├── features--setup.md
└── features--tasks.md
```

---

## 2. THE INDEX

```markdown
# taskline: Feature Catalog

## Overview

taskline shows and changes your tasks from the terminal. Use it when you do not want to open the web app.

| Category | Features | Details |
|---|---|---|
| [Setup](#setup) | 1 | [features--setup.md](features--setup.md) |
| [Task listing](#task-listing) | 2 | [features--tasks.md](features--tasks.md) |

---

## Setup

| Feature | What it does |
|---|---|
| [Sign in](features--setup.md#sign-in) | Saves your access token in the system keychain. |

---

## Task listing

| Feature | What it does |
|---|---|
| [List assigned](features--tasks.md#list-assigned) | Lists your open tasks in the default workspace. |
| [Filter today](features--tasks.md#filter-today) | Lists only the tasks due today. |
```

- The overview says what the tool is and when to use it, and nothing about the catalog itself.
- Each row reads in a few seconds. Options, exceptions and file names stand in the detail file.

---

## 3. A DETAIL FILE

```markdown
# taskline: Tasks

[All features](feature-catalog.md) · [List assigned](#list-assigned) · [Filter today](#filter-today)

---

## Filter today

Use this for your daily task list.

**Example:** `taskline list --today --json`

### How it works

- Counts from midnight to midnight on your own computer's clock.
- Combines with the tag and team filters.

### Limits

- Ignores the time zone of the workspace.

### Source

| File | Type | Role |
|---|---|---|
| `taskline/tasks.py` | Code | Filters by date |
| `manual-testing-playbook/task-listing/list-today.md` | Playbook | Lists tasks due today and compares them with the web app |

### Related

- [List assigned](#list-assigned)
```

- The opening answers "when do I need this?". The index already said what it does.
- Each bullet holds one fact, so a reader finds the one they need.
- The time zone stands under `Limits` because it surprises people.
- The Playbook row names one scenario and says what it tries.
- A feature without a test has the line `No test.` below its table.

---

## 4. RELATED RESOURCES

- [Catalog workflow](catalog-workflow.md)
- [Common pitfalls](common-pitfalls.md)
- [Index template](../../assets/catalog/feature-catalog-template.md)
- [Detail file template](../../assets/catalog/feature-catalog-snippet-template.md)
