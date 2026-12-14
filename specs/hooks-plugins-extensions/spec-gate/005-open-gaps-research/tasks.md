---
title: "Tasks: Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "open gaps research tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018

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

`R` is `specs/hooks-plugins-extensions/spec-gate/005-open-gaps-research/research`. `C` is `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the topic and the two-lineage matrix (`$R/fanout-config.json`). Verify: `fanout-run.cjs --preview` prints `"status":"preview"` with lineages `luna` and `vibe-deepseek`.
- [x] T002 Write the root config (`$R/deep-research-config.json`). Verify: it holds `"maxIterations": 5` and a `fanout` block.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Run the fan-out (`$R/lineages/`). Verify: `$R/orchestration-summary.json` prints `"succeeded": 2`.
- [x] T004 Merge the lineage registries (`$R/findings-registry.json`). Verify: `fanout-merge.cjs` prints `"merged_lineages":2`.
- [x] T005 Write the verified synthesis (`$R/research.md`). Verify: `rg -c '^## ' $R/research.md` prints 19.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Check each lineage disagreement against `$C` and the adapters. Verify: `research.md` section 10 lists four settled points.
- [x] T007 Run the two gap 8 tests. Verify: they print `12 passed` and `41 passed`.
- [x] T008 Validate the packet. Verify: `validate.sh <packet> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: both gap 8 tests green, and every rank cites a checked line
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `research/research.md`
<!-- /ANCHOR:cross-refs -->

---
