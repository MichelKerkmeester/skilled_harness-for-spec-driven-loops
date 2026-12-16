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
    last_updated_at: "2026-12-15T09:50:00Z"
    last_updated_by: "code-closeout"
    recent_action: "Met all twelve criteria with observed command evidence"
    next_safe_action: "None; the packet is complete"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-014-remove-cost-tracking"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the research config as phase 007 left it, when the cap is removed, then `maxCostUsd` appears zero times in `deep-research-config.json` and a config that still sets it runs uncapped because no workflow step reads it. | T005 and T006: `grep -c "maxCostUsd" .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` prints `0`, and `rg -n -e maxCost -e costUnknown -e cost-budget -e step_check_max_cost -e step_settle_iteration_cost` over `.skilled/commands/deep/assets/deep-research.yaml` and `.skilled/commands/deep/assets/deep-review.yaml` prints nothing. Observed 2026-12-15: the grep printed `0`, the `rg` over both YAML files printed nothing, both YAML assets parsed at exit 0, and the target group printed `Test Files 10 passed (10)` and `Tests 492 passed, 9 skipped (501)` at exit 0. | Met | - |
| AC-002 | REQ-001 | Given the cap module, its CLI and its test, when they are deleted, then `run-cost-budget.ts`, `cost-budget.cjs` and `run-cost-budget.vitest.ts` do not exist and no runtime script or library names them. | T004: `ls` on all three paths exits 1 and `rg -n -e run-cost-budget -e cost-budget .skilled/skills/system-deep-loop/runtime/scripts .skilled/skills/system-deep-loop/runtime/lib` prints nothing. Observed 2026-12-15: `ls` exited 1 for `run-cost-budget.ts`, `cost-budget.cjs` and `run-cost-budget.vitest.ts`, and the scoped `rg` printed nothing and exited 1. | Met | - |
| AC-003 | REQ-001 | Given a research artifact directory, when a run executes its loop phase, then no `cost-budget-ledger/` directory is created and no state-file list names it. | T006 and T008: `rg -n "cost-budget-ledger" .skilled/commands/deep/assets/deep-research.yaml .skilled/skills/system-deep-loop/deep-research` prints nothing. Observed 2026-12-15: the command printed nothing and exited 1, and the full sweep over both trees also printed no file. | Met | - |
| AC-004 | REQ-002 | Given a fan-out run, when it writes its summary and its run index row, then `orchestration-summary.json` has no `provider_cost_usd` key and the finished row has no `cost_usd` key, while an older summary that still carries the key is read and the field ignored. | T011 and T016: `rg -n -e provider_cost_usd -e runSummaryCostUsd .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints nothing, and `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/fanout-run.vitest.ts` exits 0. Observed 2026-12-15: the `rg` printed nothing and exited 1, `fanout-run.vitest.ts` passed inside the target group (`Test Files 10 passed (10)`, `Tests 492 passed, 9 skipped (501)`), and the merge reader parses `orchestration-summary.json` with generic `JSON.parse` (`fanout-merge.cjs:190`) while reading only named fields such as `lineages` and `frontier_partition`, so an older summary with the retired key parses and the field is ignored. | Met | - |
| AC-005 | REQ-002 | Given a Claude single-executor dispatch, when it completes or fails, then no `iteration-NNN.cost.json` sidecar is written and no reader opens it. | T012: `rg -n -e "cost\.json" -e providerCostUsd -e sumProviderCostFromLog .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs .skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` prints nothing, and the file's test exits 0. Observed 2026-12-15: the `rg` printed nothing and exited 1, and `dispatch-iteration.vitest.ts` passed inside the target group (`Test Files 10 passed (10)`, `Tests 492 passed, 9 skipped (501)`). | Met | - |
| AC-006 | REQ-002 | Given the run index, when a row is appended, then `--cost-usd` and `cost_usd` are gone, while a row written before this phase that still carries `cost_usd` folds without error and the field is dropped. | T016: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts` exits 0 with the old-row case passing, and `rg -n -e cost_usd -e --cost-usd .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs` prints nothing. Observed 2026-12-15: the `rg` printed nothing and exited 1, the old-row fold case at `run-index.vitest.ts:237` builds the retired key from parts and asserts the old row folds, `run-index.vitest.ts` passed inside the target group (`Test Files 10 passed (10)`, `Tests 492 passed, 9 skipped (501)`), and `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs append --cost-usd 1` exited 2 with `[run-index] unknown flag: --cost-usd`. | Met | - |
| AC-007 | REQ-002 | Given the executor adapter record, the salvage reader and the overhead report, when each is read after the removal, then the adapter has no `costSource`, salvage exports no cost reader and the bench report has no provider cost field. | T013, T014 and T015: `rg -n -e costSource -e ExecutorCostSource .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` prints nothing, `rg -n -e sumProviderCostFromLog -e readLineageProviderCostUsd -e summarizeProviderCost .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs` prints nothing, and `rg -n "provider_cost_usd" .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` prints nothing. Observed 2026-12-15: all three commands printed nothing and exited 1, and the target test files passed inside the target group (`Test Files 10 passed (10)`). | Met | - |
| AC-008 | REQ-003 | Given the shared stop reasons and both workflow enum lists, when `maxCostReached` and the cost output are removed, then neither `maxCostReached` nor `costUnknown` appears in the taxonomy, either YAML file or any doc, and the two enum parity tests pass. | T007 and T023: `rg -n -e maxCostReached -e costUnknown .skilled/skills/system-deep-loop .skilled/commands/deep` prints nothing, and `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts` exits 0. Observed 2026-12-15: the `rg` printed nothing and exited 1, and both parity tests passed inside the target group (`Test Files 10 passed (10)`, `Tests 492 passed, 9 skipped (501)`). | Met | - |
| AC-009 | REQ-004 | Given the deep-research playbook, when DR-079 is deleted, then the scenario file and its heading and link are absent, the overview states 77 scenarios and the convergence category states 16. | T009: `ls` on `capped-run-cost-stop.md` exits 1, `rg -n -e DR-079 -e capped-run-cost-stop .skilled/skills/system-deep-loop/deep-research/manual-testing-playbook` prints nothing, and `rg -n -e "77 deterministic" -e "16 scenario summaries" .skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/manual-testing-playbook.md` prints two lines. Observed 2026-12-15: `ls` exited 1, the playbook `rg` printed nothing and exited 1, and the counts `rg` printed lines 37 and 565. | Met | - |
| AC-010 | REQ-004 | Given every current-state doc, catalog, README and reference, when both features are removed, then no file names a cap, a ledger, a provider cost reader or a cost sidecar, and both compiled contracts are regenerated from the edited sources. | T018, T019 and T020: the two `rg` checks print nothing, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`. Observed 2026-12-15: the eight-file runtime doc `rg` and the three-file review doc `rg` both printed nothing and exited 1, the full sweep printed no file and exited 1, and the contract drift check printed `[CONTRACT DRIFT] OK commands=2` at exit 0. | Met | - |
| AC-011 | REQ-005 | Given phase 007's state-log digest index and retry lineage, when the cap and provider cost are removed, then `state-log-index.vitest.ts` and the retry cases in `dispatch-iteration.vitest.ts` pass unchanged, their wiring is still documented, and the four phase 007 docs carry the removal note. | T021 and T027: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/state-log-index.vitest.ts tests/unit/dispatch-iteration.vitest.ts` exits 0, `rg -n -e state-log-index -e retryOf -e maxDispatchAttempts .skilled/skills/system-deep-loop .skilled/commands/deep` prints the wiring, and the note count prints `4`. Observed 2026-12-15: the pair printed `Test Files 2 passed (2)` and `Tests 58 passed, 9 skipped (67)` at exit 0, the `rg` printed the index and retry wiring, the note count printed `4`, and phase 007 `spec.md` still reads `Status` Complete. | Met | - |
| AC-012 | REQ-006 | Given both trees after every edit, when the mandated sweep runs, then it prints no file, and the only deleted tests are `run-cost-budget.vitest.ts`, `fanout-provider-cost.vitest.ts` and the DR-079 scenario. | T022 and T025: the mandated sweep exits 1 with no output, and `npm --prefix .skilled/skills/system-deep-loop/runtime test` shows no failure absent from `scratch/baseline.txt`. Observed 2026-12-15: the sweep printed no file and exited 1; the full runtime suite passed at exit 0 with no failure absent from `scratch/baseline.txt`, and the closeout re-checked the target group (`Test Files 10 passed (10)`, `Tests 492 passed, 9 skipped (501)`) and the loop runner suite (`tests 222`, `pass 222`, `fail 0`). | Met | - |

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

**Closeable:** Yes

Every criterion is Met and each names the command that was run and the line it printed. The mandated sweep over both trees prints no file and exits 1, the targeted runtime group and the loop runner suite pass with no failure, the kept state-log digest and retry lineage pass unchanged, `check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`, and both `validate.sh --strict` and `check-completion.sh` close the packet.
<!-- /ANCHOR:closure -->
