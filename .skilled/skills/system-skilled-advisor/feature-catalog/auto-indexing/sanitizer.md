---
title: "Metadata and Label Sanitizers"
description: "Two sanitizers keep unsafe text out of routing: one cleans skill metadata before it is stored or scored, the other cleans the labels in responses and briefs."
trigger_phrases:
  - "metadata sanitizer"
  - "sanitizeSkillLabel"
  - "write boundary sanitizer"
  - "skill label hygiene"
version: 0.8.3.0
---

# Metadata and Label Sanitizers

## 1. OVERVIEW

Keep malformed or malicious text out of the surfaces that affect trust: SQLite rows, the scorer's input, response envelopes, hook briefs and diagnostics. Skill metadata and the labels shown to a caller each have their own sanitizer.

---

## 2. HOW IT WORKS

`lib/skill-graph/metadata-sanitizer.ts` cleans the text fields of `graph-metadata.json`:

1. `lib/skill-graph/skill-graph-db.ts` calls it before it writes `domains`, `intent_signals` and the `derived` block to SQLite.
2. `lib/scorer/projection.ts` calls it again when it loads a skill for scoring, from SQLite or straight from disk.

It collapses whitespace, then drops an empty value, a value longer than 512 characters, a value with a control character, one shaped like an instruction and one with a `..` path segment. A `source_docs` or `key_files` entry is also dropped when it resolves outside the workspace.

`sanitizeSkillLabel()` in `lib/render.ts` cleans one label at a time. `handlers/advisor-recommend.ts` applies it to every skill id, mode, redirect and status in the response, and the brief renderer applies it to what a hook prints. It strips control characters and rejects a label that holds a line break or is shaped like an instruction. A recommendation whose skill id is rejected is left out.

`lib/metrics.ts` turns the error text of a hook diagnostic into one line of at most 240 characters.

The advisor never writes `graph-metadata.json` through these sanitizers. The `derived` block there is authored, and `regenerate-skill-derived.cjs` in `sk-doc` only prunes its dead paths.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/metadata-sanitizer.ts` | Library | cleans skill metadata |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-graph/skill-graph-db.ts` | Library | sanitizes rows before the write |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | sanitizes metadata before scoring |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Library | cleans a label for a response or brief |
| `.skilled/skills/system-skilled-advisor/runtime/lib/metrics.ts` | Library | shortens diagnostic error text |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Handler | sanitizes the response envelope |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-graph-db.vitest.ts` | Automated test | stored rows and scorer input |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-renderer.vitest.ts` | Automated test | label rejection |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-privacy.vitest.ts` | Automated test | no prompt text in envelopes or diagnostics |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts` | Automated test | envelope sanitization |
| `Playbook scenario [AI-002](../../manual-testing-playbook/auto-indexing/sanitizer-boundaries.md).` | Manual playbook | Source reference |

---

## 4. SOURCE METADATA

- Group: Auto indexing
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `auto-indexing/sanitizer.md`

Related references:

- [`cli-surface/advisor-recommend.md`](../../feature-catalog/cli-surface/advisor-recommend.md).
- [`provenance-and-trust-lanes.md`](../../feature-catalog/auto-indexing/provenance-and-trust-lanes.md).
