---
title: "Feature Specification: Phase 14: remove-cost-tracking"
description: "The operator decided no dollar cap is needed, so this phase removes the phase 007 research run cost cap and every provider cost figure the system-deep-loop hub reports, and keeps the state-log digest index and retry lineage."
trigger_phrases:
  - "remove cost tracking"
  - "phase 14 remove cost tracking"
  - "remove maxCostUsd"
  - "remove provider cost reporting"
  - "remove capped run stop"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: remove-cost-tracking

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-14 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 14 of 16 |
| **Predecessor** | 013-deepseek-calibration-legs |
| **Successor** | 015-open-ends |
| **Handoff Criteria** | Every acceptance criterion is Met, the cost sweep over `.skilled/skills/system-deep-loop` and `.skilled/commands/deep` returns no match, the runtime and loop-runner suites pass, contract drift prints OK and strict validation prints `RESULT: PASSED` |

**Closeout:** every task and every P0 and P1 checklist item is ticked with observed evidence, and all twelve acceptance criteria are `Met`. The mandated sweep prints no file, the targeted runtime group prints `Test Files 10 passed (10)` and `Tests 492 passed | 9 skipped (501)`, the loop runner suite prints `tests 222`, `pass 222`, `fail 0`, the kept recovery pair passes unchanged, `check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`, `validate.sh --strict` prints `RESULT: PASSED` and `check-completion.sh` prints `RESULT: READY FOR COMPLETION`.
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the Omega follow-ups: DeepSeek Flash calibration legs, cost tracking removal and open ends specification.

**Scope Boundary**: Remove the phase 007 money cap for single-executor research and every provider cost figure the hub reports. Keep the state-log digest index and the retry lineage that phase 007 also built, and keep the fan-out cost-unit budgets, which count work units rather than dollars. No change to the system-skilled-bots run cost feature and no change to the `cli-claude-code --max-budget-usd` playbook entry.

**Dependencies**:
- Phase 007 built the `maxCostUsd` cap, `run-cost-budget.ts`, `cost-budget.cjs`, the two cost steps and `maxCostReached`. This phase removes them.
- Phases 008, 009, 011 and 012 built the provider cost summary field, the Claude cost sidecar, the adapter cost source, the overhead report field and the run index `cost_usd` field. This phase removes them.
- The deep command compiler (`compile-command-contracts.cjs`) regenerates both contract files after the workflow and presentation edits.

**Deliverables**:
- No cost cap in the research config, workflow, runtime or stop taxonomy.
- No provider cost figure in a fan-out summary, single-executor sidecar, run index row, executor adapter record or overhead report.
- Every catalog, playbook, README and reference that described either feature rewritten or removed, with the playbook counts corrected and both compiled contracts regenerated.
- Phase 007 docs carry one note that the cap was later removed; its digest index and retry lineage stay.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phase 007 added an optional `maxCostUsd` cap for single-executor research [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:19] and enforced it through `runtime/lib/deep-loop/run-cost-budget.ts` and `runtime/scripts/cost-budget.cjs` [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1105-1124] [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1812-1822]. The same phase added `maxCostReached` to the shared stop reasons and `costUnknown` to the admit and settle output [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs:14] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs:59]. Phases 008, 009 and 012 added provider dollar reporting beside it: `provider_cost_usd` in the fan-out summary [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:6584-6586], `providerCostUsd` sidecars for Claude single-executor dispatches [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:668-675], `cost_usd` in every run index row [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs:272] and a `costSource` adapter record [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:120]. The operator decided no dollar cap is needed, so this tracked state costs maintenance and misleads every run surface that still prints it.

### Purpose
Remove both cost features end to end, so no config key, stop reason, summary field, sidecar, run row, adapter record, bench field, catalog entry or playbook scenario claims a dollar figure the hub no longer enforces.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -l -i "provider_cost_usd|providerCostUsd|maxCostUsd|maxCostReached|costUnknown|cost-budget|run-cost-budget|cost_usd|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep | wc -l
      44
$ grep -c "maxCostUsd" .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json
1
$ grep -c "maxCostReached" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs
2
$ ls .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs .skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts
.skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs
```

The sweep finds 44 files across the hub and the deep command assets. The config carries one `maxCostUsd` key, the lifecycle taxonomy names `maxCostReached` twice, and both cap modules exist. The plan's survey table lists every one of the 44 files plus the files a wider sweep adds.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Delete the research run cost cap: the `maxCostUsd` config key, `run-cost-budget.ts`, `cost-budget.cjs`, the `step_reject_native_max_cost`, `step_check_max_cost` and `step_settle_iteration_cost` workflow steps, the `cost-budget-ledger/` state directory and its docs.
- Delete `maxCostReached` from the lifecycle taxonomy, both command enum lists, both mode docs and every stop-reason reference, and delete `costUnknown` with the cost output. A config that still carries `maxCostUsd` is ignored, never refused.
- Delete provider cost reporting: `provider_cost_usd` in fan-out run and salvage summaries, `providerCostUsd` in the Claude dispatch sidecar, `cost_usd` and `--cost-usd` in the run index, `costSource` in the executor adapter record, the overhead report field and the salvage cost readers.
- Scrub every current-state doc, catalog, playbook, README and reference that names either feature; delete the DR-079 capped-run scenario; correct the playbook counts from 78 to 77 and from 17 to 16; regenerate both compiled deep command contracts.
- Keep the phase 007 state-log digest index and retry lineage untouched, and add one note to the phase 007 docs that the cap was later removed.

### Out of Scope
- The system-skilled-bots run cost feature - a separate skill's budget record, not part of system-deep-loop.
- The `cli-claude-code --max-budget-usd` playbook entry - a provider flag the operator keeps.
- Fan-out cost units (`maxCostUnitsPerLineage`, `maxAggregateCostUnits`, `estimated_cost_units`) - these count work units, not dollars, and still bound a fan-out run.
- The shared `runtime/lib/hierarchical-budgets/` library - it serves more than the removed run wrapper and stays.
- Historical release changelogs - they record what an earlier version shipped and the drift check skips the `changelog` segment.
- Rewriting phase 007 acceptance statuses - the phase stays Complete; the removal is recorded as a note only.

### Files to Change

The plan's survey table is the exhaustive list: all 44 sweep hits plus `executor-config.ts`, four catalog and presentation files, both compiled contracts and four phase 007 docs. The rows below name each surface group.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts` and `.skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs` | Delete | The run cap module and its CLI |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Modify | Drop `maxCostUsd` |
| `.skilled/commands/deep/assets/deep-research.yaml` and `deep-review.yaml` | Modify | Drop cost steps, the native refusal, `maxCostReached`, `costUnknown` and the cost sidecar text |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs` | Modify | Drop `maxCostReached` from the enum and typedef |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`, `fanout-salvage.cjs`, `fanout-merge.cjs`, `dispatch-iteration.cjs`, `run-index.cjs`, `bench-fanout-overhead.cjs` | Modify | Drop the provider cost readers, summary fields, sidecar, run row field and bench field |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | Drop `ExecutorCostSource` and `costSource` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | Drop `cost_usd` from the run index row |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/*` and `deep-loop/scripts/tests/loop.test.cjs` | Modify | Retarget cost assertions; delete `run-cost-budget.vitest.ts` and `fanout-provider-cost.vitest.ts` |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/capped-run-cost-stop.md` | Delete | The DR-079 scenario |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/manual-testing-playbook.md` | Modify | Drop the DR-079 entry and correct the 78 and 17 counts |
| `.skilled/skills/system-deep-loop/deep-research/`, `deep-review/` and `runtime/` docs, catalogs and READMEs | Modify | Remove every cap, ledger, stop-reason and provider cost statement |
| `.skilled/commands/deep/assets/deep-research-presentation.txt`, `deep-review-presentation.txt` and `compiled/*.contract.markdown` | Modify | Drop the sidecar and stop values, then regenerate both contracts |
| `007-run-budgets-and-recovery/spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` | Modify | Add one note that this phase removed the cap |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Remove the phase 007 cost cap end to end. `deep-research-config.json` has no `maxCostUsd`; `run-cost-budget.ts` and `cost-budget.cjs` do not exist; `deep-research.yaml` has no `step_reject_native_max_cost`, `step_check_max_cost` or `step_settle_iteration_cost`; no run creates `cost-budget-ledger/`; and an old config that still carries `maxCostUsd` runs uncapped instead of being refused. |
| REQ-002 | Remove every provider dollar figure. `orchestration-summary.json` has no `provider_cost_usd`; a Claude single-executor dispatch writes no `iteration-NNN.cost.json`; `fanout-salvage.cjs` exports no cost reader; `run-index.cjs` accepts no `--cost-usd` and a row carries no `cost_usd`; `executor-config.ts` has no `costSource`; `bench-fanout-overhead.cjs` reports no provider cost; and old artifacts that still carry these fields read without error. |
| REQ-003 | Remove `maxCostReached` from the shared stop reasons, both workflow stop-reason enum lists and the `LoopStopReasonValue` typedef, and remove `costUnknown` with the cost steps and their JSON contract. No stop-reason reference or cost output names either, while the enum parity tests between the taxonomy and both YAML files stay green. |
| REQ-004 | Delete the DR-079 scenario and scrub every current-state doc, catalog, README and reference that names either feature; correct the deep-research playbook to 77 scenarios and the convergence category to 16; keep the playbook and catalog indexes consistent; and regenerate both compiled deep command contracts. |
| REQ-005 | Keep the phase 007 state-log digest index (`state-log-index.cjs`, its tests and its resume check) and retry lineage (`attempt`, `retryOf`, the two dispatch ceilings and their tests) working unchanged. Add one note to `007-run-budgets-and-recovery/spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` that this phase removed the cap. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | After the edits, the sweep `rg -l -i "provider_cost_usd\|providerCostUsd\|maxCostUsd\|maxCostReached\|costUnknown\|cost-budget\|run-cost-budget\|cost_usd\|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep` returns no file, and no test is deleted or weakened beyond the two cost test files this phase removes. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The sweep command over both trees prints nothing and exits 1.
- **SC-002**: `ls` on `run-cost-budget.ts`, `cost-budget.cjs`, `run-cost-budget.vitest.ts`, `fanout-provider-cost.vitest.ts` and `capped-run-cost-stop.md` exits 1 for every path.
- **SC-003**: A run index row holds no `cost_usd` key in `run-index.vitest.ts`, and a fan-out summary holds no `provider_cost_usd` in `fanout-run.vitest.ts`.
- **SC-004**: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`.
- **SC-005**: `state-log-index.vitest.ts` and the retry cases in `dispatch-iteration.vitest.ts` pass unchanged, and `rg -n "state-log-index|retryOf|maxDispatchAttempts" .skilled/skills/system-deep-loop .skilled/commands/deep` still prints their wiring.
- **SC-006**: The playbook states 77 scenarios and the convergence category states 16, and the DR-079 heading and link are absent.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 007, 008, 009, 011 and 012 are Complete and their edits are in the tree | The removal anchors move or vanish | Read each file before editing and re-sweep after every work package |
| Dependency | The deep command compiler and the contract drift check | Both contracts fail when a source edit lands without a regenerate | Regenerate both contracts as one task, then run the drift check |
| Risk | Enum parity tests compare `STOP_REASONS` with both YAML lists | One side keeps `maxCostReached` and the suite fails | Remove the value from the taxonomy and both YAML files in one work package |
| Risk | Old summaries and run rows still carry cost fields | A reader that requires the field breaks an old run | New readers ignore unknown fields; add a fixture with the old field present |
| Risk | The salvage cost readers are shared by merge, run and dispatch | Deleting a reader before its callers breaks three scripts | Remove callers first, then the readers, then the exports |
| Risk | Playbook and catalog counts drift | The DR-079 removal leaves 78/17 and a broken link | Update both counts and the index in the same task, then sweep the ids |
| Risk | Workers run the full runtime suite under host load | Wall-clock assertions can fail outside this packet | Compare against the captured baseline and name an out-of-scope failure as such |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The removal adds no workflow step; a capped research iteration loses one `cost-budget.cjs` process and one sidecar write.
- **NFR-P02**: The fan-out summary loses one per-lineage log read per run, so the measured overhead does not increase.

### Security
- **NFR-S01**: No dollar figure, cap or ledger path is written to any run artifact after this phase.
- **NFR-S02**: Old cost sidecars and ledgers are never read, so no removed reader can leak a path or a provider payload.

### Reliability
- **NFR-R01**: An old `deep-research-config.json` with `maxCostUsd`, an old summary with `provider_cost_usd` and an old run row with `cost_usd` each read without error.
- **NFR-R02**: Removing a cost field never changes a stop decision: the remaining stop reasons and the fan-out cost-unit guards behave as before.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a research config with `maxCostUsd: null` already runs no cost step, and after this phase the key itself is absent.
- Maximum input: a migrated summary that still carries `provider_cost_usd` for many lineages is read and the field ignored; the run index fold drops `cost_usd` from old rows.
- Failure path: a Claude log with no result event and a run with no artifact directory both behave as today, because nothing reads cost anymore.
- Backward config: an operator config that still sets `maxCostUsd: 5` runs uncapped and does not fail init; the docs say the key is ignored.
- Leftover ledger: a `cost-budget-ledger/` directory from an earlier run stays on disk, is never opened and is not named by any state-file list.
- Fan-out cost units: a lineage over `maxCostUnitsPerLineage` still stops the fan-out, because that guard counts work units and is out of scope.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 18/25 | Two files deleted, about 20 code and test files edited, about 25 docs edited or deleted |
| Risk | 12/25 | Shared stop reasons, an adapter record and a run index schema change; all removals are backward tolerant |
| Research | 8/20 | The survey and the sibling 007 docs give the full inventory; no new design |
| **Total** | **38/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Do historical changelog entries that mention the cost sidecar get rewritten? Decision: no. A release note records what that version shipped, and the drift check skips the `changelog` segment.
- Does the phase 007 packet change status when its cap is removed? Decision: no. It shipped green and stays Complete; the removal is a note in its docs.
- Is an old `maxCostUsd` config refused? Decision: no. The key is ignored, so an operator does not have to edit a config to run.
<!-- /ANCHOR:questions -->

---
