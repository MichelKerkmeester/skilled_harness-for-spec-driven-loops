---
title: "Implementation Summary"
description: "The deep loops no longer stop a research run on a dollar cap or report a provider cost figure anywhere; the state-log digest index, retry lineage and fan-out cost-unit budgets stay."
trigger_phrases:
  - "remove cost tracking implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking"
    last_updated_at: "2026-12-15T09:55:00Z"
    last_updated_by: "code-closeout"
    recent_action: "Closed the packet; every task, checklist item and acceptance criterion is met"
    next_safe_action: "None; the packet is complete"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-014-remove-cost-tracking"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 014-remove-cost-tracking |
| **Status** | Complete |
| **Completed** | 2026-12-15 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Deep research no longer stops at a dollar cap, and the hub no longer writes or reports a provider cost figure. The state-log digest index, the retry lineage and the fan-out work-unit budgets are unchanged, an old config that still sets `maxCostUsd` runs uncapped, and old summaries and run-index rows that still carry the retired fields read without error.

### Phase 14: remove-cost-tracking

The cost cap left through every layer it touched. `deep-research-config.json` no longer carries `maxCostUsd`. `run-cost-budget.ts` and `cost-budget.cjs` are deleted, along with the `step_reject_native_max_cost`, `step_check_max_cost` and `step_settle_iteration_cost` steps that wired the cap into `deep-research.yaml`. `maxCostReached` is gone from the shared stop taxonomy and from both workflow enum lists, `costUnknown` left with the cost output, and no run creates a `cost-budget-ledger/` directory.

Provider cost reporting is gone end to end. `fanout-run.cjs` and `fanout-merge.cjs` no longer write or tabulate `provider_cost_usd`, and `fanout-salvage.cjs` exports none of the three cost readers (`sumProviderCostFromLog`, `readLineageProviderCostUsd`, `summarizeProviderCost`). A Claude single-executor dispatch writes no `iteration-NNN.cost.json` sidecar. `run-index.cjs` accepts no `--cost-usd` flag and stores no `cost_usd` field, while its fold still reads an old row that carries one. `executor-config.ts` has no `ExecutorCostSource` or `costSource`, `bench-fanout-overhead.cjs` reports no provider cost, and the loop runner's finished row no longer carries `cost_usd`.

The current-state docs, catalogs, READMEs and references in `deep-research`, `deep-review` and `runtime` no longer describe a cap, a ledger, a cost stop or a provider cost. The DR-079 capped-run playbook scenario is deleted and the playbook counts drop from 78 to 77 scenarios and from 17 to 16 in the convergence category. Both compiled deep command contracts are regenerated from the edited workflow and presentation sources. The four phase 007 docs carry one note that this phase removed the cap, with no status or task-state change; the digest index and retry lineage stay.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts`, `.skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs` | Deleted | Remove the research run cost cap module and its CLI |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts`, `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-provider-cost.vitest.ts` | Deleted | Remove the tests for the deleted cap and provider cost modules |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/capped-run-cost-stop.md` | Deleted | Remove the DR-079 capped-run scenario |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Modified | Drop `maxCostUsd` |
| `.skilled/commands/deep/assets/deep-research.yaml`, `.skilled/commands/deep/assets/deep-review.yaml` | Modified | Drop the cost steps, native refusal, `maxCostReached`, `costUnknown` and the cost sidecar text |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs` | Modified | Drop `maxCostReached` from the typedef and `STOP_REASONS` |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`, `fanout-merge.cjs`, `fanout-salvage.cjs`, `dispatch-iteration.cjs`, `run-index.cjs`, `bench-fanout-overhead.cjs` and `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | Drop the provider cost readers, summary fields, Claude sidecar, run-index field, bench fields and loop row field |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modified | Drop `ExecutorCostSource` and `costSource` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/bench-fanout-overhead.vitest.ts`, `dispatch-iteration.vitest.ts`, `executor-adapter-capabilities.vitest.ts`, `executor-audit.vitest.ts`, `fanout-claude-stream-json.vitest.ts`, `fanout-run.vitest.ts`, `lifecycle-taxonomy.vitest.ts`, `run-index.vitest.ts`, `synthesis-closeout-run-identity.vitest.ts` and `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | Retarget the cost assertions and fixtures, keeping the old-row fold case |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/manual-testing-playbook.md` | Modified | Delete the DR-079 entry and correct the scenario and category counts |
| `.skilled/skills/system-deep-loop/deep-research/SKILL.md`, `README.md`, `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `feature-catalog/state-management/config-management.md` and `.skilled/skills/system-deep-loop/deep-review/SKILL.md`, `references/protocol/loop-protocol.md`, `references/state/state-jsonl.md`, `references/convergence/convergence-recovery.md`, `feature-catalog/loop-lifecycle/executor-selection-contract.md` | Modified | Remove the cap, ledger, stop-reason and cost sidecar statements |
| `.skilled/skills/system-deep-loop/runtime/scripts/README.md`, `references/script-interface-contract.md`, `lib/deep-loop/README.md`, `tests/unit/README.md`, `feature-catalog/feature-catalog.md`, `feature-catalog/fanout/fanout-run.md`, `fanout-salvage.md`, `fanout-merge.md`, `feature-catalog/executor/executor-config.md` | Modified | Remove the provider cost rows, fields and explanations |
| `.skilled/commands/deep/assets/deep-research-presentation.txt`, `.skilled/commands/deep/assets/deep-review-presentation.txt` and `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, `deep-review.contract.markdown` | Modified | Drop the stopped cost text and regenerate both compiled contracts |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Modified | Record one note that this phase removed the cost cap |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The phase landed in commit `5273bca5fcc` (`feat(system-deep-loop): add DeepSeek Flash calibration legs and drop cost tracking`), which carries the cost-tracking removals across the survey files, the wider sweep and the phase 007 note. This closeout read the packet, reran the open checks from the repository root on 2026-12-15 and recorded what each command printed.

The fresh checks ran in this order. The mandated sweep printed no line and exited 1; `ls` exited 1 on each of the five removed paths; `grep -c "maxCostUsd"` on the research config printed `0`. `node --check` exited 0 for the eight edited CommonJS scripts, both YAML assets parsed at exit 0, `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exited 0 with no diagnostics, `check-documentation-drift.cjs --facts` printed `{"errors": []}` at exit 0, `check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2`, and `sync-runtime-mirrors.cjs --check` printed `[runtime-mirror-sync] PASS: 125 mirrors across 4 trees are in sync.` The targeted ten-file runtime group printed `Test Files 10 passed (10)` and `Tests 492 passed | 9 skipped (501)` at exit 0, the loop runner suite printed `tests 222`, `pass 222`, `fail 0`, and the kept recovery pair printed `Test Files 2 passed (2)` and `Tests 58 passed | 9 skipped (67)`. `run-index.cjs append --cost-usd 1` exited 2 with `[run-index] unknown flag: --cost-usd`, and `run-index.cjs list --limit nope` exited 2. The playbook count lines sit at 37 and 565, the phase 007 note count printed `4`, and the scratch directory holds only `sweep.txt`, `baseline.txt` and `.gitkeep`.

The full runtime suite passed on the earlier closeout runs: T025 records `Test Files 246 passed | 1 skipped (247)` and `Tests 4459 passed | 16 skipped (4475)` at exit 0, and the orchestrator's recorded closure suite passed with `4466 passed, 0 failed`. A fresh full-suite rerun during this doc closeout was blocked by a host-level Xcode license error that made `/usr/bin/git` and `/usr/bin/python3` exit 69; it reported 26 failures across 10 files outside this packet, while every targeted runtime file and the loop runner suite passed again. `validate.sh --strict` printed `RESULT: PASSED` and `check-completion.sh` printed `RESULT: READY FOR COMPLETION`.

### Deviations From The Plan

- There were no scope deviations. The work follows the plan's three work packages in order, and the closeout keeps to the packet's task, acceptance, spec and summary documents.
- The closeout's full-suite rerun could not finish green because the host's `/usr/bin/git` and `/usr/bin/python3` stopped working mid-run with Xcode license exit 69. The failure is environmental and outside this packet; the earlier recorded full-suite pass stands, and no test was edited or weakened.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Delete callers before the salvage readers and exports | Fan-out run, merge and dispatch stopped importing the readers before the reader functions left, so every intermediate tree loaded and no caller broke |
| Ignore an old `maxCostUsd` rather than refusing it | An operator config that still carries the key runs uncapped without an edit, and no workflow step reads the key |
| Keep the fan-out cost units | `maxCostUnitsPerLineage`, `maxAggregateCostUnits` and `estimated_cost_units` count work units rather than dollars and still bound a fan-out run |
| Leave historical release changelogs and phase 007 statuses untouched | A release note records what that version shipped, and phase 007 shipped green; its docs carry one removal note and no task or status changes |
| Keep old artifacts readable | New readers ignore unknown fields, and the run-index fold drops the retired key from an old row without error |
| Keep the state-log digest index and retry lineage | Those recovery features are independent of the cap and still pass unchanged |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Mandated cost sweep (`rg -l -i` over `.skilled/skills/system-deep-loop` and `.skilled/commands/deep`) | PASS — no file, exit 1 |
| `ls` on the five removed paths | PASS — exit 1 for each path |
| `grep -c "maxCostUsd"` on the research config | PASS — `0` (grep exit 1) |
| `node --check` on the eight edited CommonJS scripts | PASS — exit 0 |
| YAML parse of both deep workflow assets | PASS — exit 0 |
| `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` | PASS — exit 0, no diagnostics |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` | PASS — `[CONTRACT DRIFT] OK commands=2`, exit 0 |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` | PASS — `{"errors": []}`, exit 0 |
| `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` | PASS — `PASS: 125 mirrors across 4 trees are in sync`, exit 0 |
| Targeted runtime group (10 files) | PASS — `Test Files 10 passed (10)`, `Tests 492 passed, 9 skipped (501)`, exit 0 |
| Loop runner suite (`node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/`) | PASS — `tests 222`, `pass 222`, `fail 0`, exit 0 |
| Kept recovery pair (`state-log-index.vitest.ts`, `dispatch-iteration.vitest.ts`) | PASS — `Test Files 2 passed (2)`, `Tests 58 passed, 9 skipped (67)`, exit 0 |
| `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs append --cost-usd 1` | PASS — exit 2, `[run-index] unknown flag: --cost-usd` |
| `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs list --limit nope` | PASS — exit 2, `--limit must be a non-negative integer, got nope` |
| Playbook counts (`rg -n -e "77 deterministic" -e "16 scenario summaries"` on the playbook index) | PASS — lines 37 and 565 |
| Phase 007 removal note count | PASS — `4` |
| Full runtime suite (`npm --prefix .skilled/skills/system-deep-loop/runtime test`) | PASS on the recorded runs — `4466 passed, 0 failed` per the orchestrator's closure result and `Tests 4459 passed, 16 skipped (4475)` in T025; a fresh rerun was blocked by the host Xcode license error on `/usr/bin/git` (exit 69), outside this packet |
| `validate.sh --strict` | PASS — `RESULT: PASSED` |
| `check-completion.sh` | PASS — `RESULT: READY FOR COMPLETION` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Old cost artifacts stay on disk unread.** A `cost-budget-ledger/` directory or an `iteration-NNN.cost.json` sidecar from an earlier run is never opened, never named by a state-file list and never cleaned. Remove it by hand if disk cleanup matters; old `orchestration-summary.json` and run-index rows keep their retired fields until rewritten, and no hub reader reads them.
2. **Historical release changelogs still mention the removed features.** They record what an earlier release shipped and the documentation drift check skips the `changelog` segment; no current-state doc names a cap, a ledger or a provider cost figure.
3. **The removal is not reversible by config.** Restoring the cap or provider cost means reverting the cost-tracking changes in commit `5273bca5fcc`, and no stored artifact is migrated in either direction.
4. **The sweep is a literal token check.** A future doc that describes provider cost in words without one of the swept tokens would not match the sweep; the drift rules and review are what catch that.
5. **Fan-out cost-unit budgets remain by design.** A run can still stop on `max_cost_units_per_lineage`; those units count work, not dollars.
<!-- /ANCHOR:limitations -->

---
