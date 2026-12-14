---
title: "Implementation Plan: Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018"
description: "Run a two-lineage deep-research fan-out on the eight gaps, then verify every disputed claim against the spec-gate code before ranking the fixes."
trigger_phrases:
  - "open gaps research plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (ESM hooks), TypeScript |
| **Framework** | Skilled spec-gate hooks across eight runtimes |
| **Storage** | JSON gate state under `.skilled/skills/.state/spec-gate` |
| **Testing** | node:test and vitest |

### Overview
`/deep:research:auto` runs two `cli-*` lineages in a fan-out, five iterations each, writing into `research/`. The orchestrator merges the lineages, checks each disagreement by reading `spec-gate-core.mjs` and its adapters, and runs the two gap 8 tests. The output is the ranked plan in `research/research.md`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The eight gaps and their source packets are named in the topic
- [x] Executors fixed by the operator: Luna max fast, DeepSeek Flash max through Vibe
- [x] Fan-out preview builds both lineage commands

### Definition of Done
- [x] `research/orchestration-summary.json` shows 2 of 2 lineages succeeded
- [x] Both gap 8 tests run, printing `12 passed` and `41 passed`
- [x] `validate.sh --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Fan-out research, then verification.

### Key Components
- **`fanout-run.cjs`**: spawns the two lineages, each with its own state under `research/lineages/<label>/`.
- **`fanout-merge.cjs`**: merges the lineage registries into `research/findings-registry.json`.

### Data Flow
The topic file and matrix go into `fanout-run.cjs`. Each lineage writes iterations and deltas, `fanout-merge.cjs` consolidates them, and the orchestrator writes `research/research.md` from the iterations plus its own checks.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup writes the config and previews the fan-out. Research runs the two lineages. Verification checks the claims and validates the packet.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

No code changes. The two gap 8 test files are the only runs, and they establish the current state rather than test a change.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

`codex` 0.177.3 on the GPT provider, and `vibe` 3.2.1 with the repository roster.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Research artifacts only. Delete `research/` and restore the packet docs from git to roll back.
<!-- /ANCHOR:rollback -->

---
