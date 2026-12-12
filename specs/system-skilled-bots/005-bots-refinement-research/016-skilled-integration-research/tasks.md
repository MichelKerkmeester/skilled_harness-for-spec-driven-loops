---
title: "Tasks: Phase 16: Skilled integration research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "skilled integration research tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 16: Skilled integration research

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

`C` is `specs/system-skilled-bots/005-bots-refinement-research/016-skilled-integration-research`. `R` is `$C/research`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Bind the run and write its config (`$R/deep-research-config.json`). Verify: `jq -r .maxIterations $R/deep-research-config.json` prints 10. Evidence: maxIterations 10, stopPolicy max-iterations, executor native.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run ten iterations (`$R/iterations/`). Verify: `ls $R/iterations/iteration-*.md | wc -l` prints 10. Evidence: 10 files, each `verify-iteration.cjs` OK.
- [x] T003 Synthesize the ranked recommendations (`$R/research.md`). Verify: `rg -n '^## ' $R/research.md` lists the synthesis sections. Evidence: sections 1 to 18, Eliminated Alternatives, Divergence Map and Convergence Report; closeout exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Re-open the cited code for the top ten recommendations (`$R/research.md`). Verify: each top row names the file the orchestrator opened. Evidence: section 18; iteration 10 re-read 18 claims, the orchestrator re-read rows 1 to 5 and 8.
- [x] T005 Validate the packet (`$C/spec.md`). Verify: `validate.sh $C --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `research/research.md` holds the ranked list and the strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Prior bots research**: See `../research/research.md`
<!-- /ANCHOR:cross-refs -->

---
