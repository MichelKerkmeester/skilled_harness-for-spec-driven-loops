---
title: "Tasks: Phase 17: messaging channels research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "messaging channels research tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 17: messaging channels research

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

`C` is `specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research`. `R` is `$C/research`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Bind the run and write its config (`$R/deep-research-config.json`). Verify: `jq -r .maxIterations $R/deep-research-config.json` prints 10. Evidence: config written with maxIterations 10, stopPolicy max-iterations, executor native.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run ten iterations (`$R/iterations/`). Verify: `ls $R/iterations/iteration-*.md | wc -l` prints 10. Evidence: 10 files, each `verify-iteration.cjs` OK.
- [x] T003 Synthesize the recommendations (`$R/research.md`). Verify: `rg -n '^## ' $R/research.md` lists the synthesis sections. Evidence: sections 1 to 18, Eliminated Alternatives, Divergence Map and Convergence Report; closeout exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Spot-check cited runtime lines for the top recommendations (`$R/research.md`). Verify: each checked citation opens at the named line. Evidence: section 18 table, six rows, all confirmed.
- [x] T005 Validate the packet (`$C/spec.md`). Verify: `validate.sh $C --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `research/research.md` holds ranked recommendations and the strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Prior channel build**: See `../../003-openbot-parity-build/011-messaging-channels/spec.md`
<!-- /ANCHOR:cross-refs -->

---
