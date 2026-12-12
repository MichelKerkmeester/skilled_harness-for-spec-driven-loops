---
title: "Tasks: Phase 9: omega-study"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "omega study tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: omega-study

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`S` is this folder, `specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study`. `R` is `S/research`. Commands run from the repository root.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Wait for the running fan-out to exit (`R/orchestration-summary.json`). Verify: `node -e` over that file prints `total=2 succeeded=2 failed=0`.
- [x] T002 Merge the two lineage registries (`R/findings-registry.json`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs --loop-type research --artifact-dir R` exits 0 and prints `"merged_lineages":2`.
- [x] T003 Emit the resource map from the lineage deltas (`R/resource-map.md`). Verify: `reduce-state.cjs S --emit-resource-map --fanout-resource-map-only` exits 0 and prints `"deltaSourceCount": 20`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 [P] Catalog and source-check lineage A (`S/scratch/catalog-a-opus-medium.md`). Verify: `rg -c '^### A-' S/scratch/catalog-a-opus-medium.md` prints 31.
- [x] T005 [P] Catalog and source-check lineage B (`S/scratch/catalog-b-deepseek-flash-opencode-go.md`). Verify: `rg -c '^### B-' S/scratch/catalog-b-deepseek-flash-opencode-go.md` prints 40.
- [x] T006 Write the synthesis with Opus 5.5 at xhigh effort (`R/research.md`). Verify: `rg -n '^## (11\.|Eliminated Alternatives|Divergence Map|12\.)' R/research.md` prints four lines in that order.
- [x] T007 Write the plain-language summary (`R/findings-plain-language.md`). The harness refused a sub-agent write of a findings report file, so the main session wrote the handed-back text verbatim. Verify: `rg -c 'R[0-9]+' R/findings-plain-language.md` prints a count above 0.
- [x] T008 Append the convergence report and run the synthesis close-out (`R/research.md`). Verify: `synthesis-closeout.cjs --mode research` exits 0 and `rg -c 'synthesis_complete' R/deep-research-state.jsonl` prints 1.
- [x] T009 Write the generated findings block under the questions anchor (`S/spec.md`). Verify: `rg -c 'deep-research/spec-findings' S/spec.md` prints 2.
- [x] T010 Mark the root config complete (`R/deep-research-config.json`). Verify: `node -e` over that file prints `complete`.
- [x] T011 Add the reading-order README (`R/README.md`). Verify: `rg -c 'findings-plain-language.md' R/README.md` prints a count above 0.
- [x] T012 Add the 009 row to the parent phase map (`specs/system-deep-loop/loop-architecture/002-graph-engineering/spec.md`). Verify: `rg -c '009-omega-study' <that file>` prints 1.
- [x] T013 Add the 009 row to the program index (`specs/system-deep-loop/loop-architecture/002-graph-engineering/context-index.md`). Verify: `rg -c '009-omega-study' <that file>` prints a count above 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Route the continuity save through the writer (`S/implementation-summary.md`). Verify: `generate-context.js <payload> S --full-auto` exits 0 and `rg -n 'recent_action' S/implementation-summary.md` shows the omega synthesis.
- [x] T015 Validate this packet strictly (`S`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh S --strict` prints `RESULT: PASSED`.
- [x] T016 Validate the parent strictly (`specs/system-deep-loop/loop-architecture/002-graph-engineering`). Verify: `validate.sh <parent> --strict` prints `RESULT: PASSED`, or every error it prints predates this phase.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [x] `R/research.md` carries every recommendation and the strict validation run printed `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `research/research.md`
<!-- /ANCHOR:cross-refs -->

---
