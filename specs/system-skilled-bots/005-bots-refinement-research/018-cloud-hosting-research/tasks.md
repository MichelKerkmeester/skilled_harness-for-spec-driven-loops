---
title: "Tasks: Phase 18: Cloud hosting research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cloud hosting research tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 18: Cloud hosting research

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

`C` is `specs/system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research`. `R` is `$C/research`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Bind the run and write its config (`$R/deep-research-config.json`). Verify: `jq -r .maxIterations $R/deep-research-config.json` prints 10. Evidence: maxIterations 10, stopPolicy max-iterations, executor native.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run ten iterations (`$R/iterations/`). Verify: `ls $R/iterations/iteration-*.md | wc -l` prints 10. Evidence: 10 files, each `verify-iteration.cjs` printed OK.
- [x] T003 Synthesize the ranked recommendations (`$R/research.md`). Verify: `rg -n '^## ' $R/research.md` lists sections 1 to 17, Eliminated Alternatives, Divergence Map and Convergence Report. Evidence: closeout exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Re-open the load-bearing runtime citations (`$R/research.md`). Verify: `sed -n 28p .skilled/skills/system-skilled-bots/runtime/lib/answer.ts` mentions a standing grant. Evidence: `answer.ts:28`, `skills.ts:161`, `runner.ts:476`, `state-root.ts:117` re-opened by the orchestrator; push/PR grep zero hits.
- [x] T005 Validate the packet (`$C/spec.md`). Verify: `validate.sh $C --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `research/research.md` holds ranked recommendations, an architecture sketch, a phased rollout, effort and risk, and the strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Synthesis**: See `research/research.md`
<!-- /ANCHOR:cross-refs -->

---
