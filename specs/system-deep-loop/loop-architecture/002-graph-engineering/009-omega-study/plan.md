---
title: "Implementation Plan: Phase 9: omega-study"
description: "Research-only plan: a two-lineage /deep:research fan-out studies the omega repository, then the /deep:research synthesis and save phases merge, source-check and write up the findings for the system-deep-loop hub."
trigger_phrases:
  - "omega study plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: omega-study

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown research documents over a Node.js runtime that is read, never changed |
| **Framework** | The `/deep:research` fan-out workflow (`.skilled/commands/deep/assets/deep-research.yaml`) |
| **Storage** | The `research/` packet: JSONL state logs, JSON registries and per-lineage folders |
| **Testing** | `validate.sh --strict`, `fanout-merge.cjs` and `synthesis-closeout.cjs` exit codes |

### Overview
Two lineages of 10 iterations each (Claude Opus 5.5 at medium effort and DeepSeek v4.1 flash through OpenCode) studied the vendored omega checkout against the system-deep-loop hub. This phase runs the workflow's synthesis and save phases over their output. Every load-bearing finding is opened at its cited omega and deep-loop lines before it reaches `research/research.md`, so the synthesis carries checked findings only.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Both lineages exited: `orchestration-summary.json` reports `succeeded: 2` and `failed: 0`
- [x] Each lineage state log holds 10 iteration records with the route-proof fields
- [x] The vendored omega checkout exists at `context/omega/`

### Definition of Done
- [x] `fanout-merge.cjs --loop-type research` exits 0 and writes `fanout-attribution.md`
- [x] `synthesis-closeout.cjs --mode research` exits 0 and the gateway records `synthesis_complete`
- [x] `validate.sh <this folder> --strict` prints `RESULT: PASSED`
- [x] Docs updated (spec, plan, tasks and implementation summary)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Fan-out research synthesis.

### Key Components
- **`runtime/scripts/fanout-run.cjs`**: ran the two lineages, each in `research/lineages/<label>/`.
- **`runtime/scripts/fanout-merge.cjs`**: folds both lineage registries into the root registry and writes the attribution table.
- **`runtime/scripts/synthesis-closeout.cjs`**: checks that the synthesis artifacts and registry agree, then stages the `synthesis_complete` event for the append gateway.
- **`research/research.md`**: the single source of truth for the findings, with a verification ledger for every load-bearing claim.

### Data Flow
Lineage iterations and deltas feed the merged registry and the resource map. Two catalog passes list and source-check each lineage's findings in `scratch/`. The orchestrator re-opens the top findings at source, then writes `research.md`, the plain-language summary and the generated findings block in `spec.md`.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup waits for the running fan-out to exit and runs `fanout-merge.cjs`. Implementation catalogs and source-checks both lineages, then writes `research/research.md`, `research/findings-plain-language.md` and the spec docs. Verification runs `synthesis-closeout.cjs`, the continuity save and `validate.sh --strict` on this folder and on the parent. The ordered work lives in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study --strict` must print `RESULT: PASSED`. The research claims are tested by opening each cited omega and deep-loop line, and the verification ledger in `research/research.md` records what each check found.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Node.js and bash. The gitignored omega checkout at `../context/omega/` must stay in place for anyone who wants to recheck a citation. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the synthesis is found to misstate a finding. Revert the commit that adds this packet's synthesis files. No `.skilled/` file changes in this phase, so nothing in the runtime needs reverting.
<!-- /ANCHOR:rollback -->

---
