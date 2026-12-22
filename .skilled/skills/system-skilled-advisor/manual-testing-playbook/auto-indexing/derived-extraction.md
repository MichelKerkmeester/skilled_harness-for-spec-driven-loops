---
title: "AI-001 Deterministic Derived Extraction"
description: "Manual validation that derived/extract.ts produces deterministic n-gram and pattern extractions from SKILL.md frontmatter, body, examples, references, assets, intent_signals, source_docs and key_files."
trigger_phrases:
  - "ai-001"
  - "derived extraction"
  - "deterministic n-gram"
  - "graph-metadata derived"
version: 0.8.3.0
id: AI-001
category: auto_indexing
stage: routing
expected_workflow_mode: system-skilled-advisor
expected_leaf_resources: []
---

# AI-001 Deterministic Derived Extraction

Prompt: Manual validation that derived/extract.ts produces deterministic n-gram and pattern extractions from SKILL.md frontmatter, body, examples, references, assets, intent_signals, source_docs and key_files.


---

## 1. OVERVIEW

Validate that derived extraction in `lib/derived/extract.ts` produces deterministic, stable output from SKILL.md frontmatter, body, fenced examples, `references/**`, `assets/**`, `intent_signals`, `source_docs` and declared `key_files` and that it never mutates SKILL.md.

---

## 2. SCENARIO CONTRACT

- The advisor package is installed (`node_modules` present).

The extractor writes no file, so its test suite is the way to run it. The suite builds a throwaway skill with a `SKILL.md`, `references/`, `assets/` and declared key files.

---

## 3. TEST EXECUTION

### Commands

1. Run the extraction suite twice from the repository root:

```bash
cd .skilled/skills/system-skilled-advisor/runtime
node_modules/.bin/vitest run tests/lifecycle-derived-metadata.vitest.ts
node_modules/.bin/vitest run tests/lifecycle-derived-metadata.vitest.ts
```

2. Confirm that no tracked file changed:

```bash
git status --short ..
```

### Expected

- Both runs exit 0. `AC-1 and B1 extract deterministic derived metadata from every approved source category` is among the passing tests.
- `git status` prints the same lines as before the runs, so extraction changed no `SKILL.md` and no `graph-metadata.json`.
- The key file test passes, so absolute, escaping and symlinked-out paths stay out of the extracted values.

### Evidence

- Capture each command's output and exit status.
- Record the passing test names and the `git status` output before and after.

### Pass / Fail

- **Pass**: Every expected signal holds.
- **Fail**: Any expected signal differs.

### Failure Triage

| Symptom | Detection | Action |
| --- | --- | --- |
| Non-deterministic output | The determinism test fails | Inspect `extract.ts` sort order and provenance fingerprints. |
| A tracked file changed | `git status` shows a new line | Block release. Extraction must never write a file. |
| Unexpected inputs scraped | The key file test fails | Audit `extract.ts` input enumeration. |

---

## 4. SOURCE FILES

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Scenario [AI-002](../../manual-testing-playbook/auto-indexing/sanitizer-boundaries.md), A7 sanitizer boundary enforcement.
- Scenario [AI-003](../../manual-testing-playbook/auto-indexing/provenance-and-trust-lanes.md), provenance and trust lane tagging.
- Feature [`auto-indexing/derived-extraction.md`](../../feature-catalog/auto-indexing/derived-extraction.md).
- Source: `.skilled/skills/system-skilled-advisor/runtime/lib/derived/extract.ts`.

---

## 5. SOURCE METADATA

- Group: Auto Indexing
- Playbook ID: AI-001
- Canonical root source: manual-testing-playbook.md
- Feature file path: auto-indexing/derived-extraction.md
