---
title: "Acceptance Criteria: Phase 14: remove-cost-tracking"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "remove cost tracking acceptance criteria"
  - "remove maxCostUsd acceptance"
  - "remove provider cost acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking"
    last_updated_at: "2026-12-14T13:50:00Z"
    last_updated_by: "spec-author"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Implement the tasks and record each observed result"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-014-remove-cost-tracking"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: remove-cost-tracking

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking
**Level:** 2
**Status:** Draft
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the research config as phase 007 left it, when the cap is removed, then `maxCostUsd` appears zero times in `deep-research-config.json` and a config that still sets it runs uncapped because no workflow step reads it. | T005 and T006: `grep -c "maxCostUsd" .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` prints `0`, and `rg -n "maxCost|cost-budget|step_check_max_cost|step_settle_iteration_cost" .skilled/commands/deep/assets/deep-research.yaml` prints nothing. | Unmet | - |
| AC-002 | REQ-001 | Given the cap module, its CLI and its test, when they are deleted, then `run-cost-budget.ts`, `cost-budget.cjs` and `run-cost-budget.vitest.ts` do not exist and no runtime script or library names them. | T004: `ls` on all three paths exits 1 and `rg -n "run-cost-budget|cost-budget" .skilled/skills/system-deep-loop/runtime/scripts .skilled/skills/system-deep-loop/runtime/lib` prints nothing. | Unmet | - |
| AC-003 | REQ-001 | Given a research artifact directory, when a run executes its loop phase, then no `cost-budget-ledger/` directory is created and no state-file list names it. | T006 and T008: `rg -n "cost-budget-ledger" .skilled/commands/deep/assets/deep-research.yaml .skilled/skills/system-deep-loop/deep-research` prints nothing. | Unmet | - |
| AC-004 | REQ-002 | Given a fan-out run, when it writes its summary and its run index row, then `orchestration-summary.json` has no `provider_cost_usd` key and the finished row has no `cost_usd` key, while an older summary that still carries the key is read and the field ignored. | T011 and T016: `rg -n "provider_cost_usd|runSummaryCostUsd" .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints nothing, and `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/fanout-run.vitest.ts` exits 0. | Unmet | - |
| AC-005 | REQ-002 | Given a Claude single-executor dispatch, when it completes or fails, then no `iteration-NNN.cost.json` sidecar is written and no reader opens it. | T012: `rg -n "cost\.json|providerCostUsd|sumProviderCostFromLog" .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs .skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` prints nothing, and the file's test exits 0. | Unmet | - |
| AC-006 | REQ-002 | Given the run index, when a row is appended, then `--cost-usd` and `cost_usd` are gone, while a row written before this phase that still carries `cost_usd` folds without error and the field is dropped. | T016: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts` exits 0 with the old-row case passing, and `rg -n "cost_usd|--cost-usd" .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs` prints nothing. | Unmet | - |
| AC-007 | REQ-002 | Given the executor adapter record, the salvage reader and the overhead report, when each is read after the removal, then the adapter has no `costSource`, salvage exports no cost reader and the bench report has no provider cost field. | T013, T014 and T015: `rg -n "costSource|ExecutorCostSource" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` prints nothing, `rg -n "sumProviderCostFromLog|readLineageProviderCostUsd|summarizeProviderCost" .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs` prints nothing, and `rg -n "provider_cost_usd" .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` prints nothing. | Unmet | - |
| AC-008 | REQ-003 | Given the shared stop reasons and both workflow enum lists, when `maxCostReached` and the cost output are removed, then neither `maxCostReached` nor `costUnknown` appears in the taxonomy, either YAML file or any doc, and the two enum parity tests pass. | T007 and T023: `rg -n "maxCostReached|costUnknown" .skilled/skills/system-deep-loop .skilled/commands/deep` prints nothing, and `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts` exits 0. | Unmet | - |
| AC-009 | REQ-004 | Given the deep-research playbook, when DR-079 is deleted, then the scenario file and its heading and link are absent, the overview states 77 scenarios and the convergence category states 16. | T009: `ls` on `capped-run-cost-stop.md` exits 1, `rg -n "DR-079|capped-run-cost-stop" .skilled/skills/system-deep-loop/deep-research/manual-testing-playbook` prints nothing, and `rg -n "77 deterministic|16 scenario summaries" .skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/manual-testing-playbook.md` prints two lines. | Unmet | - |
| AC-010 | REQ-004 | Given every current-state doc, catalog, README and reference, when both features are removed, then no file names a cap, a ledger, a provider cost reader or a cost sidecar, and both compiled contracts are regenerated from the edited sources. | T018, T019 and T020: the two `rg` checks print nothing, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`. | Unmet | - |
| AC-011 | REQ-005 | Given phase 007's state-log digest index and retry lineage, when the cap and provider cost are removed, then `state-log-index.vitest.ts` and the retry cases in `dispatch-iteration.vitest.ts` pass unchanged, their wiring is still documented, and the four phase 007 docs carry the removal note. | T021 and T027: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/state-log-index.vitest.ts tests/unit/dispatch-iteration.vitest.ts` exits 0, `rg -n "state-log-index|retryOf|maxDispatchAttempts" .skilled/skills/system-deep-loop .skilled/commands/deep` prints the wiring, and the note count prints `4`. | Unmet | - |
| AC-012 | REQ-006 | Given both trees after every edit, when the mandated sweep runs, then it prints no file, and the only deleted tests are `run-cost-budget.vitest.ts`, `fanout-provider-cost.vitest.ts` and the DR-079 scenario. | T022 and T025: `rg -l -i "provider_cost_usd|providerCostUsd|maxCostUsd|maxCostReached|costUnknown|cost-budget|run-cost-budget|cost_usd|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep` exits 1 with no output, and `npm --prefix .skilled/skills/system-deep-loop/runtime test` shows no failure absent from `scratch/baseline.txt`. | Unmet | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

AC-001 is unmet until the cap layer and its stop reasons leave the tree, and AC-012 closes only when the sweep prints no file over both trees.
<!-- /ANCHOR:closure -->
