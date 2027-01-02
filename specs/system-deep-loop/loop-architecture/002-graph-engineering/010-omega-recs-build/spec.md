---
title: "Feature Specification: Build the omega study recommendations for the system-deep-loop hub"
description: "Phase parent for building the 51 remaining omega study recommendations (R5 to R9 and R11 to R56) across the system-deep-loop hub and its research, review and loop modes, in twelve Level 2 children built in dependency order."
trigger_phrases:
  - "omega recs build phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build"
    last_updated_at: "2026-12-13T06:27:46Z"
    last_updated_by: "template-author"
    recent_action: "Phase parent created, child phases own continuity"
    next_safe_action: "Plan or resume a child phase folder"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-omega-recs-build"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->
<!-- CONTENT DISCIPLINE: PHASE PARENT
  FORBIDDEN content (do NOT author at phase-parent level):
    - merge/migration/consolidation narratives (consolidate*, merged from, renamed from, collapsed, X→Y, reorganization history)
    - migrated from, ported from, originally in
    - heavy docs: plan.md, tasks.md, decision-record.md, implementation-summary.md — these belong in child phase folders only
  REQUIRED content (MUST author at phase-parent level):
    - Root purpose: what problem does this entire phased decomposition solve?
    - Sub-phase list: which child phase folders exist and what each one does
    - What needs done: the high-level outcome the phases work toward
-->

# Feature Specification: Build the omega study recommendations for the system-deep-loop hub

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | 010-omega-recs-build |
| **Predecessor** | [009-omega-study](../009-omega-study/spec.md) |
| **Successor** | None |
| **Handoff Criteria** | Every child phase passes its tests, `validate.sh --strict` and its review, and closes through its own `acceptance-criteria.md` |
| **Remaining** | None. Children 001 to 017 are Complete, and 017 waits only on the operator logging the second OpenCode Go account into its pool data home; phase 010 closed on the 016 calibration (`016-calibration-isolation-rerun/evidence/README.md`): eight of nine cells graded, Pi review recorded as a real outcome. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The omega study (`../009-omega-study/`) found 56 ways the system-deep-loop hub and its research, review and loop modes let a run look better than it is. A loop pins a verify that only its author checked. Review findings are checked in the session that wrote them. Evidence is accepted on shape alone. Fan-out hides what happened across lineages. Benchmarks score process and never outcome, and the hub docs state counts and wiring that nothing checks. R1 to R4 are already built in `008-dynamic-loop-mode/013-verify-integrity`. The operator excluded R10 (an OS sandbox for write workers). The other 51 recommendations, R5 to R9 and R11 to R56, are still unbuilt.

### Purpose
Build all 51 recommendations as working code so the deep-loop modes can show what their runs checked, who checked it and what it cost, and each phase ships green on its own.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level, apart from `decision-record.md`, which holds the operator decisions and the build order that span the phases. All detailed planning, task breakdowns and per-phase decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The 51 omega study recommendations R5 to R9 and R11 to R56, split across twelve Level 2 children.
- The system-deep-loop hub runtime, its loop, research and review modes, the `/deep:*` command workflow assets and the shared behavior benchmark.
- The build dependency graph below, which fixes when each phase may start.

### Out of Scope
- R1 to R4, already built in `008-dynamic-loop-mode/013-verify-integrity`.
- R10, an OS sandbox for write workers. The operator excluded it.
- Any change outside the system-deep-loop hub, its `/deep:*` commands and the benchmark the children name.

### Files to Change
Audit summary of the files more than one phase edits. Per-phase detail lives in each child's plan.md.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | Modify | 004, 005, 006, 007, 009, 012 | Compiled review contract, regenerated by each phase that edits a review source |
| `.skilled/commands/deep/assets/deep-review.yaml` | Modify | 004, 005, 006, 007, 012 | Review second opinion, evidence capture, synthesis telemetry, retry lineage and run rows |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | 001, 002, 003, 007, 012 | Verify review gate, record rows, scorer isolation, budgets and the finished row |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modify | 001, 002, 003, 007, 012 | Runner tests for each `loop.cjs` change |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` | Modify | 005, 006, 007, 012 | Compiled research contract, regenerated by each phase that edits a research source |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Modify | 001, 002, 003, 012 | Loop command workflow steps and the scheduled run rows |
| `.skilled/commands/deep/assets/deep-research.yaml` | Modify | 005, 006, 007, 012 | Evidence capture, synthesis claims and prompt budget, budget refusal and run rows |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Modify | 001, 002, 003, 007 | Loop contract for the new rows, flags and fields |
| `.skilled/skills/system-deep-loop/deep-loop/README.md` | Modify | 001, 002, 003 | Loop mode README for the review gate, record rows and scorer flags |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Modify | 001, 002, 003 | Loop mode skill doc for the same flags and rows |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` | Modify | 001, 002, 003 | Loop feature catalog entries |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md` | Modify | 001, 002, 003 | Loop manual testing playbook entries |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | 004, 008, 009 | Second executor, pool width and executor guards |
| `.skilled/skills/system-deep-loop/runtime/scripts/README.md` | Modify | 005, 011, 012 | Runtime scripts README for the evidence sidecar, fan-out overhead script and doc-truth rules |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | 008, 009, 012 | Pool records, executor preflight and run rows |
| `.skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs` | Modify | 006, 007, 012 | Claim-heading invariant, closeout rows and run identity |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Modify | 008, 009, 012 | Fan-out run tests for pool records, preflight and run rows |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Modify | 001, 002 | Loop command presentation text for the review gate and record rows |
| `.skilled/skills/system-deep-loop/benchmark/README.md` | Modify | 011, 012 | Benchmark README for result labels, then its doc-truth anchors |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/stop-values.md` | Modify | 002, 007 | Stop values for the final and budget stops |
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Modify | 005, 006 | Research iteration template for evidence fields and the source-read index |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Modify | 006, 007 | Research loop protocol for synthesis claims and budget refusal |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Modify | 005, 006 | Research reducer for trust tiers and confirmation counts |
| `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` | Modify | 004, 006 | Review convergence doc for the check status and per-dimension yield |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Modify | 004, 009 | Review loop protocol for the second opinion and executor guards |
| `.skilled/skills/system-deep-loop/runtime/lib/README.md` | Modify | 004, 012 | Runtime lib README for the adjudication module and doc-truth anchors |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | 007, 009 | Uncertain-write reporting, then secret redaction before signing |
| `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` | Modify | 004, 012 | Gate status map and doc-truth rules |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Modify | 004, 006 | Check status, per-dimension yield and confirmation telemetry |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modify | 007, 009 | Retry lineage, then secret redaction and the no-question guard |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Modify | 005, 008 | Seal untrust reason and lineage clustering |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Modify | 004, 005 | Review reducer for adjudication fields and trust tiers |
| `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-receipts.test.ts` | Modify | 007, 009 | Audit receipt tests for uncertain writes and redaction |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts` | Modify | 004, 012 | Drift check tests for the gate status map and doc-truth rules |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Modify | 005, 006 | Research reducer tests |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Modify | 004, 005 | Review reducer tests |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Modify | 007, 009 | Dispatch tests for retry lineage and redaction |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts` | Modify | 004, 008 | Executor config tests for the second executor and pool width |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Modify | 005, 008 | Fan-out merge tests for the seal reason and lineage clustering |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Modify | 005, 009 | Evidence sidecar tests, then secret masking |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts` | Modify | 004, 006 | Stop-decision tests for the check status and confirmation counts |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts` | Modify | 006, 012 | Closeout tests for the claim headings and run rows |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md` | Modify | 010, 011 | Behavior benchmark README for outcome scoring and result labels |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modify | 010, 011 | Outcome scoring and result labels |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` | Modify | 010, 011 | Benchmark framework doc for outcome fields and labels |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` | Modify | 010, 011 | Benchmark tests README |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | Modify | 010, 011 | Benchmark runner tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children. Every child is Level 2, so each one closes through its own `acceptance-criteria.md`.

| Phase | Folder | Focus | R ids | Status |
|-------|--------|-------|-------|--------|
| 1 | [001-loop-verify-review-gate/](001-loop-verify-review-gate/spec.md) | A second-executor review of every mutating verify before the :auto pin and on every verify swap | R5 (and the open half of R2) | Complete |
| 2 | [002-loop-runner-record-rows/](002-loop-runner-record-rows/spec.md) | Started, final and rollback rows plus duration, producer and tree fingerprint fields in the loop state log | R11, R12, R13, R32, R34 | Complete |
| 3 | [003-loop-scorer-isolation/](003-loop-scorer-isolation/spec.md) | Repeated scorer trials, an isolated scorer root, split diagnose and confirm data and rollback of failed edits | R27, R28, R33, R35 | Complete |
| 4 | [004-review-second-opinion/](004-review-second-opinion/spec.md) | Blinded adjudication by a second executor, a refutation pass, a check status, per-dimension yield and a truthful security banner | R6, R7, R15, R20, R26, R49 | Complete |
| 5 | [005-citation-and-evidence-integrity/](005-citation-and-evidence-integrity/spec.md) | A runner-computed evidence sidecar, sealed iteration files, trust tiers and answer-key warnings | R8, R16, R25, R39, R48 | Complete |
| 6 | [006-research-synthesis-honesty/](006-research-synthesis-honesty/spec.md) | Independent confirmation counts, claim and non-claim sections with a closeout check, a source-read index and a prompt budget with must-keep markers and a cut report | R14, R31, R50, R51 | Complete |
| 7 | [007-run-budgets-and-recovery/](007-run-budgets-and-recovery/spec.md) | A money cap for single-executor research, uncertain-write reporting, retry lineage and a state log digest | R17, R36, R37, R38 | Complete |
| 8 | [008-fanout-merge-and-pool/](008-fanout-merge-and-pool/spec.md) | Pool width records, worker scheduling and pause, and lineage corroboration and severity disagreement in the merge | R22, R23, R24, R44, R45, R47 | Complete |
| 9 | [009-executor-guards-and-secrets/](009-executor-guards-and-secrets/spec.md) | Measured sandbox claims, a no-question guard, a widened-sandbox refusal, one secret redaction module and a credential record | R19, R40, R41, R42, R43 | Complete |
| 10 | [010-outcome-quality-fixtures/](010-outcome-quality-fixtures/spec.md) | Outcome scoring in the behavior benchmark with three starter fixtures and sealed answer keys | R9 | Complete |
| 11 | [011-benchmark-and-experiment-labels/](011-benchmark-and-experiment-labels/spec.md) | Benchmark result labels, paired hub-version comparison, an experiment record and fan-out overhead numbers | R18, R29, R30, R46 | Complete |
| 12 | [012-doc-truth-and-run-scheduling/](012-doc-truth-and-run-scheduling/spec.md) | Doc drift rules for wiring, commands, paths, excerpts and counts, plus scheduled runs and a cross-run record | R21, R52, R53, R54, R55, R56 | Complete |
| 13 | [013-deepseek-calibration-legs/](013-deepseek-calibration-legs/spec.md) | Three DeepSeek Flash benchmark legs with a command-kind start rule, plus phase 010's live binding and calibration runs on all three | R9 follow-up | Complete |
| 14 | [014-remove-cost-tracking/](014-remove-cost-tracking/spec.md) | Remove the research cost cap and every provider dollar figure the hub reports, keeping the state-log digest index and retry lineage | R17 removal | Complete |
| 15 | [015-open-ends/](015-open-ends/spec.md) | Close the report index mismatch, record the main-merge and follow-up operator decisions, check the root folders and record the comment-hygiene exemption as out of scope | None | Complete |
| 16 | [016-calibration-isolation-rerun/](016-calibration-isolation-rerun/spec.md) | Keep sealed keys out of subject reach, fix the Vibe and Pi legs, rerun the nine calibration cells strictly sequentially and point phase 010's evidence here | R9 follow-up | Complete |
| 17 | [017-quota-and-stall-recovery/](017-quota-and-stall-recovery/spec.md) | Recover fan-out workers from provider rate limits and quota stops, reroute a spent OpenCode Go account to a second one, and check the stall watchdog's warnings, in four child phases | Hapimatic follow-up | Complete |
| 18 | [018-verify-review-cap/](018-verify-review-cap/spec.md) | Cap the verify review of a deep loop at two failed reviews before a pin and give the prompt a threshold that judges an honest worker | None | Complete |

### Build Order

The phase number is the map order, not the build order. The build follows the dependency graph below: the build starts each phase once every phase it depends on is built and green, and phases with no path between them may build side by side. Every file that two or more phases edit lies on a dependency path between those phases, so no two phases that can build at once share a file. The longest chain is 001, 002, 003, 007, 009, 012, six links long.

| Phase | Starts after | Why |
|-------|--------------|-----|
| 001 | None | 001 opens the `loop.cjs` chain. |
| 004 | None | 004 shares no file with 001 and has no code dependency on it. It heads the review chain. |
| 002 | 001 | 002 follows 001 on `loop.cjs`, its test, `deep-loop.yaml`, `loop-contract.md` and the loop docs, and needs 001's `isWorkRow`, review row and `--no-review` flag. |
| 005 | 004 | 005 follows 004 on the review reducer, its test, `deep-review.yaml` and the review contract, and reads 004's `claim_adjudication` fields. |
| 010 | 001 | 010's loop scenarios pass `--no-review`, which 001 adds. |
| 003 | 002 | 003 follows 002 on `loop.cjs`, its test, `deep-loop.yaml`, `loop-contract.md` and the loop docs. |
| 006 | 004, 005 | 006 follows 004 on `convergence.cjs`, its stop-decision test and the review convergence doc. It follows 005 on `deep-research.yaml`, `deep-review.yaml`, the research reducer and template and both contracts. |
| 008 | 004, 005 | 008 follows 004 on `executor-config.ts` and its test, and 005 on `fanout-merge.cjs`, its test and the seal untrust reason. |
| 007 | 003, 005, 006 | 007 is the next `loop.cjs` phase after 003. It follows 006 on `synthesis-closeout.cjs`, `deep-research.yaml`, the research loop protocol and both contracts, and 005 on the capture-step slot. |
| 011 | 003, 008, 010 | 011 requires `wilsonInterval` from 003's `trial-stats.cjs`, 008's fan-out overhead numbers and pool test baseline and 010's `behavior-bench-run.cjs`, `framework.md` and outcome fields. |
| 009 | 004, 005, 007, 008 | 009 follows 007 on `executor-audit.ts`, `dispatch-iteration.cjs` and their tests, so `redactSecrets` is the last step before signing. It follows 008 on `fanout-run.cjs` and `executor-config.ts`, 004 on the review loop protocol and 005 on the evidence capture module it masks. |
| 012 | Every other phase | 012 is last. Its `loop.cjs` finished row follows 007, its `fanout-run.cjs` rows follow 008 and 009, its synthesis and `deep-research.yaml` rows follow 006 and 007, its drift rules follow 004's gate status map and the wiring 004, 005 and 007 add, its path rule covers 010's new scenarios and it follows 011 on `benchmark/README.md` and `runtime/scripts/README.md`. |

The six waves below summarize the graph. A phase's wave is one more than the latest wave among the phases it depends on. The waves are not gates: a phase starts as soon as its own dependencies are built, without waiting for the rest of the wave before it.

| Wave | Phases |
|------|--------|
| 1 | 001, 004 |
| 2 | 002, 005, 010 |
| 3 | 003, 006, 008 |
| 4 | 007, 011 |
| 5 | 009 |
| 6 | 012 |

Where a phase regenerates a compiled contract or golden fixture while another phase builds beside it in the same working tree, the other phase reruns its contract-drift and golden checks after that phase lands before it reads a failure as its own.

The ADR in `decision-record.md` records the order proposals this order rejected and why.

### Phase Transition Rules

- A phase is green when its tests pass, `validate.sh --strict` prints `RESULT: PASSED` and its review is clean. It then closes through its `acceptance-criteria.md`.
- A green phase is pushed to main before its dependents start.
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None at the parent level. Each child records its own open questions.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Decision Record**: See `decision-record.md` for the cross-phase operator decisions and the build order
- **Source study**: See `../009-omega-study/research/research.md` for the 56 recommendations
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer

---

<!-- ANCHOR:requirements -->
## 5. REQUIREMENTS

- The twelve children together build R5 to R9 and R11 to R56, and each R id has one owning child in the map above.
- Each child starts once every phase it depends on in the dependency graph above is built and green. The six waves summarize that graph.
- All 51 recommendations ship as working code.
- Each child closes through its own `acceptance-criteria.md`.
<!-- /ANCHOR:requirements -->
