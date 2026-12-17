---
title: "Tasks: Phase 25: hapimatic-core research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "hapimatic core research tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 25: hapimatic-core research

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

`C` is `specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research`. `R` is `$C/research`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Bind the run and write its config (`$R/deep-research-config.json`). Verify: `jq -r '.executor.kind + " " + .executor.model + " " + .executor.reasoningEffort' $R/deep-research-config.json` prints `cli-codex gpt-6.3-astra medium`. Evidence: printed as expected; `gpt-6.3-astra` is the id in `~/.codex/models_cache.json` and a smoke `codex exec` reported `model: gpt-6.3-astra`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run iterations until codex reports a usage limit (`$R/iterations/`). Verify: `ls $R/iterations/iteration-*.md | wc -l` prints 7, and the iteration 8 `dispatch_failure` row carries `executorUnavailable: true`. Evidence: 7 files, each `verify-iteration.cjs` printed `OK iteration N complete`; iteration 8 stopped on "You've hit your usage limit" with no redispatch.
- [x] T003 Synthesize the recommendations (`$R/research.md`). Verify: `rg -n '^## ' $R/research.md` lists Ranked Recommendations, License, Eliminated Alternatives, Divergence Map, Supported Claims, Non-Claims and Convergence Report. Evidence: sections present; `synthesis-closeout.cjs` exit 0 and the gateway recorded `synthesis-complete`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Re-open the load-bearing citations (`$R/research.md`). Verify: each re-opened bots and hapimatic line says what the synthesis claims. Evidence: bots `request-queue.ts:77,217-233,858-859`, `request-drain.ts:261-264,565-568,818-821`, `dispatch.ts:995-998,1183-1184`, `status-index.ts:819-826`, `chat.rs:445-449,756-762`, `run-cost.ts:379-384`; hapimatic `rateLimitDetector.ts:148-166`, `autoRecoveryService.ts:924-965`, `sessionData.ts:375-402`, `runAgentSession.ts:187,402-407`, `transcriptIndexStore.ts:408-420`, `telemetry/executor.ts:194-221`.
- [x] T005 Validate the packet (`$C/spec.md`). Verify: `validate.sh $C --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `research/research.md` holds recommendations that each carry a gap, evidence in both repositories, the reason bots misses it, the smallest change and a decision-record check, plus the license finding, and the strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Synthesis**: See `research/research.md`
<!-- /ANCHOR:cross-refs -->

---
