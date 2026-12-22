---
title: "Tasks: Phase 1: Software factory loop bots research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "research software factory loop bots tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: Software factory loop bots research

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

`C` is `specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots`. `R` is `$C/research`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Bind the run and write its config (`$R/deep-research-config.json`). Verify: `jq -r .maxIterations $R/deep-research-config.json` prints 10. Evidence: maxIterations 10, stopPolicy max-iterations, executor native.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run ten iterations (`$R/iterations/`). Verify: `ls $R/iterations/iteration-*.md | wc -l` prints 10. Evidence: 10.
- [x] T003 Synthesize the design basis (`$R/research.md`). Verify: `rg -n '^## ' $R/research.md` lists a design per bot, the repo profile, the extension path, the runtime gaps and the build order. Evidence: sections 4, 5, 6, 9 and 10.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Open the load-bearing citations again (`$R/research.md`). Verify: each opened line says what the synthesis claims. Evidence: about 40 ranges opened, none contradicted the text.
- [x] T005 Validate the packet (`$C/spec.md`). Verify: `validate.sh $C --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `research/research.md` holds a loop design for each of the four bots, one repo profile, one extension path and a phased build order, and the strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Synthesis**: See `research/research.md`
<!-- /ANCHOR:cross-refs -->

---
