---
title: "Tasks: Phase 23: Omega research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "omega research tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 23: Omega research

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

`C` is `specs/system-skilled-bots/005-bots-refinement-research/023-omega-research`. `R` is `$C/research`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Bind the run and write its config (`$R/deep-research-config.json`). Verify: `jq -r .maxIterations $R/deep-research-config.json` prints 10. Evidence: maxIterations 10, stopPolicy max-iterations, executor native.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run ten iterations (`$R/iterations/`). Verify: `ls $R/iterations/iteration-*.md | wc -l` prints 10. Evidence: 10 files, each `verify-iteration.cjs` printed `OK iteration N complete`.
- [x] T003 Synthesize the ranked recommendations (`$R/research.md`). Verify: `rg -n '^## ' $R/research.md` lists the numbered sections, Eliminated Alternatives, Divergence Map and Convergence Report. Evidence: sections 1 to 17 plus the three named sections; closeout exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Re-open the load-bearing citations (`$R/research.md`). Verify: each re-opened bots and Omega line says what the synthesis claims. Evidence: `request-drain.ts:208`, `request-queue.ts:49`, `runner.ts:540`, `runner.ts:1714-1721`, `pull-request.ts:232-244`, Omega `runs-attempt-budget.ts:5-11` and `studio/src/runs/crons.ts:16,40-41` re-opened by the orchestrator.
- [x] T005 Validate the packet (`$C/spec.md`). Verify: `validate.sh $C --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `research/research.md` holds ranked recommendations per bots mode, effort, risk, a phased adoption order and a do-not-take list, and the strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Synthesis**: See `research/research.md`
<!-- /ANCHOR:cross-refs -->

---
