---
title: Feature Catalog Detail File Template
description: Template for the detail files of a feature catalog, features.md and features--<subject>.md, with one section shape per feature.
trigger_phrases:
  - "feature catalog detail file"
  - "feature catalog category file"
  - "category file template"
  - "feature catalog snippet"
  - "feature section scaffold"
importance_tier: normal
contextType: general
version: 1.0.6.0
---

# Feature Catalog Detail File Template

A detail file holds everything about its features. It stands beside the index as `references/feature-catalog/features.md` or `references/feature-catalog/features--{SUBJECT}.md`.

---

## 1. OVERVIEW

### Purpose

The index names each feature and says in one sentence what it does. The detail file tells a reader what to use the feature for, how it works, where it stops and which files hold it. Every feature has the same parts, so a reader knows where to look.

### Usage

Copy the scaffold in section 3 for each detail file and repeat the feature part for each feature. The name of the file follows this table:

| Catalog | File name |
|---|---|
| One detail file | `features.md` |
| More detail files | `features--<subject>.md` for each, named after what the file holds |
| A router or an export rule names the path of one feature | `features--<subject>.md` with that one feature in it |

Merge small categories until a file holds about 20,000 to 40,000 bytes. A file is never larger than 40,000 bytes. Split it by subject when it grows past that.

An app is not a skill. Its detail files stand in `feature-catalog/` and have the same names and shape.

---

## 2. FRONTMATTER CONTRACT

One block for the whole file, none for a single feature.

```yaml
---
title: "{SYSTEM_NAME}: {Subject}"
description: "{One line on what this file covers}"
trigger_phrases:
  - "{feature one heading}"
  - "{feature one other phrase, tool or command name}"
  - "{feature two heading}"
importance_tier: normal
contextType: general
version: 1.0.0.0
---
```

- `trigger_phrases` holds phrases for every feature in the file. Start with the exact heading of each feature.
- `description` covers the file. The sentence on a single feature stands in the index only.
- `version` has four parts.

---

## 3. TEMPLATE SCAFFOLD

Copy everything inside the code fence into the detail file.

```markdown
---
title: "{SYSTEM_NAME}: {Subject}"
description: "{One line on what this file covers}"
trigger_phrases:
  - "{feature one heading}"
  - "{feature two heading}"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# {SYSTEM_NAME}: {Subject}

[All features](feature-catalog.md) · [{Feature one}](#{feature-one-slug}) · [{Feature two}](#{feature-two-slug})

---

## {Feature one}

{What someone uses it for, in one to three short sentences.}

**Example:** `{one real command or call}`

### How it works

- {One fact.}
- {One fact.}

### Limits

- {What it refuses, leaves out or does not do.}

### Source

| File | Type | Role |
|---|---|---|
| `{path/to/code}` | Code | {What this file does for the feature} |
| `{path/to/test}` | Test | {What the test proves} |
| `manual-testing-playbook/{category}/{scenario}.md` | Playbook | {What the scenario tries} |

### Related

- [{Feature two}](#{feature-two-slug})

---

## {Feature two}

{What someone uses it for.}

### How it works

- {One fact.}

### Source

| File | Type | Role |
|---|---|---|
| `{path/to/code}` | Code | {Role} |

No test.
```

---

## 4. AUTHORING NOTES

**Top of the file**

- The line below the H1 links back to the index and to every feature in the file.
- One H2 per feature. Its text equals the name in the index row, character for character.
- A horizontal rule stands before each feature.
- A slug follows the GitHub rule: lower case, only letters, digits, spaces, hyphens and underscores stay, then each space becomes a hyphen. A second heading with the same slug gets `-1`.

**Opening**

- Say what someone uses the feature for. Do not repeat the sentence from the index.
- Put one real command or call under **Example:** when the feature has one. Use a code block when it needs more than one line. Leave it out when the feature has none.

**How it works**

- Short bullets with one fact each. A numbered list for steps in order.
- No paragraph or bullet over 90 words.
- Use H4 headings only when a feature has more than about eight bullets.
- Describe what the caller sees, not how the code is built.
- Mark a feature that is not built yet in the first bullet.

**Limits**

- Exceptions, refusals, known gaps and what the feature leaves to something else. Leave the part out when there are none.

**Source**

- One table for code, documents and tests, with `File`, `Type` and `Role`.
- Types are `Code`, `Config`, `Document`, `Test`, `Playbook`, `Fixture` and `Benchmark`. Do not invent others.
- A `Test` or `Playbook` row names one file that exists, never a folder.
- Write the line `No test.` below the table when no test or scenario covers the feature.
- Write a path from the package root or from the repository root.

**Related**

- Only links that help the reader. Name the subject in the link text, never a file name. Leave the part out when nothing helps.

**What stays out**

- Counts and dated measurements that go stale.
- Packet numbers and phase history.
- Numbered headings and a `SOURCE METADATA` part.

---

## 5. CHECKLIST

`validate_catalog_package.py` checks the shape. Check the rest by reading:

```markdown
- [ ] The opening says what the feature is for and does not repeat the index
- [ ] Each bullet holds one fact that is true today
- [ ] The example runs as written
- [ ] The test or scenario in the Source table really covers this feature
- [ ] Trigger phrases cover every feature in the file
- [ ] The file is at most 40,000 bytes
```
