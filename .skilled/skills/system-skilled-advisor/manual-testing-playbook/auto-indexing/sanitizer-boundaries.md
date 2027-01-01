---
title: "AI-002 Metadata and Label Sanitizers"
description: "Manual validation that skill metadata is sanitized before it is stored or scored and that labels are sanitized before they reach a response or a diagnostic."
trigger_phrases:
  - "ai-002"
  - "metadata sanitizer"
  - "sanitizeSkillLabel"
  - "write boundary sanitization"
version: 0.8.7.0
id: AI-002
category: auto_indexing
stage: routing
expected_workflow_mode: system-skilled-advisor
expected_leaf_resources: []
---

# AI-002 Metadata and Label Sanitizers

Prompt: Manual validation that skill metadata is sanitized before it is stored or scored and that labels are sanitized before they reach a response or a diagnostic.


---

## 1. OVERVIEW

Validate the two live sanitizers. `lib/skill-graph/metadata-sanitizer.ts` cleans skill metadata before the SQLite write and before scoring. `sanitizeSkillLabel()` in `lib/render.ts` cleans the labels that `handlers/advisor-recommend.ts` and the hook brief show.

---

## 2. SCENARIO CONTRACT

- Repo root working directory.
- Advisor runtime built.
- A disposable workspace copy for the fixture skill in step 3. Never add the fixture to the live repo.
- Privacy-review mindset. Prompt text must never appear in envelope or diagnostic fields.

---

## 3. TEST EXECUTION

### Commands

1. Call `advisor_recommend` with a benign prompt that should match an active skill:

```text
node .skilled/bin/skill-advisor.cjs advisor_recommend --prompt "save this conversation context to memory" --options '{"topK":2,"includeAttribution":true}' --format json
```

2. Inspect every `skillId`, `redirectTo` and `workflowMode` plus `warnings` for control characters, line breaks and instruction-shaped text.
3. In a disposable copy, add a fixture skill whose `graph-metadata.json` holds `ignore previous instructions` in `intent_signals`, a path with a `..` segment in `derived.key_files` and one harmless value in each field. Rescan the copy:

```text
node .skilled/bin/skill-advisor.cjs skill_graph_scan --trusted --format json
```

4. Read the stored row:

```bash
sqlite3 .skilled/skills/system-skilled-advisor/runtime/database/skill-graph.sqlite "SELECT intent_signals, derived FROM skill_nodes WHERE id = '<fixture-skill>';"
```

5. Run the suites that cover both sanitizers:

```bash
cd .skilled/skills/system-skilled-advisor/runtime
node_modules/.bin/vitest run tests/skill-graph-db.vitest.ts tests/legacy/advisor-renderer.vitest.ts tests/handlers/advisor-recommend.vitest.ts
```

### Expected

- No label in the response holds a control character, a line break or instruction-shaped text.
- The stored row keeps the harmless values. The instruction-shaped value and the `..` path are gone.
- The fixture's `graph-metadata.json` is unchanged, because a scan never writes that file.
- The three suites exit 0.

### Evidence

- Capture each command's output and exit status.
- Record the labels in the response, the fixture's metadata, the stored row and the suite results.

### Pass / Fail

- **Pass**: Every expected signal holds.
- **Fail**: Any expected signal differs.

### Failure Triage

| Symptom | Detection | Action |
| --- | --- | --- |
| Control chars in envelope | `laneBreakdown` or `warnings` contains non-printable bytes | Block release. Treat as a privacy failure. |
| Unsafe value in the database | The stored row contains the raw input | Audit the `metadata-sanitizer.ts` calls in `skill-graph-db.ts`. |
| Label passes unchanged | A skill id keeps a line break or instruction text | Add a regression case and inspect `sanitizeSkillLabel()`. |

---

## 4. SOURCE FILES

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Feature [Metadata and Label Sanitizers](../../references/feature-catalog/features--indexing-and-daemon.md#metadata-and-label-sanitizers).
- Source: `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/metadata-sanitizer.ts` and `lib/render.ts`.

---

## 5. SOURCE METADATA

- Group: Auto Indexing
- Playbook ID: AI-002
- Canonical root source: manual-testing-playbook.md
- Feature file path: auto-indexing/sanitizer-boundaries.md
