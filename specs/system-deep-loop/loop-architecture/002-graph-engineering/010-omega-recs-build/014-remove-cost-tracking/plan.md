---
title: "Implementation Plan: Phase 14: remove-cost-tracking"
description: "This plan deletes the phase 007 research run cost cap and every provider dollar figure the system-deep-loop hub reports, rewrites the catalogs, playbooks and references that described them, regenerates both compiled deep command contracts, and proves the removal with a repository sweep and the existing test suites."
trigger_phrases:
  - "remove cost tracking plan"
  - "remove maxCostUsd plan"
  - "remove provider cost plan"
  - "phase 14 remove cost tracking plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: remove-cost-tracking

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS runtime scripts, TypeScript modules, YAML command assets and Markdown |
| **Framework** | Vitest 4 in the deep-loop runtime, `node --test` for the `/deep:loop` runner |
| **Storage** | None after the removal; old cost ledgers and sidecars stay on disk unread |
| **Testing** | Targeted vitest files, the loop runner suite, the contract drift check and strict validation |

### Overview
This is a subtraction, not a new feature. The cost cap leaves through the config key, two modules, three workflow steps and the cost stop reason, and provider cost leaves through the salvage readers, the Claude sidecar, the fan-out summary, the run index row, the overhead report and the adapter record. Every current-state doc that named either feature is rewritten or deleted in the same pass, the DR-079 scenario leaves the playbook with its two counts corrected, and both compiled command contracts are regenerated. The proof is a clean sweep over both trees plus the runtime and runner suites.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Baseline at the planning HEAD (recorded before planning)

The sweep below is the inventory this plan works from. Every "no matches" claim in this phase compares against this block.

```text
$ rg -l -i "provider_cost_usd|providerCostUsd|maxCostUsd|maxCostReached|costUnknown|cost-budget|run-cost-budget|cost_usd|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep | wc -l
      44
$ grep -c "maxCostUsd" .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json
1
$ grep -c "maxCostReached" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs
2
```

### Definition of Ready
- [ ] The sweep above prints 44 files before the first edit.
- [ ] The targeted runtime baseline is captured: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/bench-fanout-overhead.vitest.ts tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` prints its pass count into `scratch/baseline.txt`.
- [ ] The runner baseline is captured: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints its `tests`, `pass` and `fail` lines into the same file.
- [ ] Phases 007, 008, 009, 011 and 012 are Complete and their cost code is in the tree.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] The sweep prints no file over `.skilled/skills/system-deep-loop` and `.skilled/commands/deep`.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`.
- [ ] The targeted runtime files pass and the full runtime suite shows no new failure against `scratch/baseline.txt`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `fail 0`.
- [ ] The playbook states 77 scenarios and 16 in the convergence category.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Subtract one feature end to end.

### Key Components
- **Cost cap layer (deleted)**: `deep-research-config.json` carried `maxCostUsd`; `deep-research.yaml` admitted and settled it through `cost-budget.cjs`; `run-cost-budget.ts` wrapped `HierarchicalBudgetAuthority`; the ledger sat at `{artifact_dir}/cost-budget-ledger/`; `maxCostReached` carried the stop and `costUnknown` marked a spend the provider never reported. Every link in that chain is removed, and an old config key is ignored.
- **Provider cost layer (deleted)**: `fanout-salvage.cjs` read `step_finish` and `total_cost_usd` from a lineage log; `dispatch-iteration.cjs` wrote the Claude sidecar; `fanout-run.cjs` and `fanout-merge.cjs` wrote and tabulated `provider_cost_usd`; `run-index.cjs` stored `cost_usd`; `bench-fanout-overhead.cjs` reported it; `executor-config.ts` declared a `costSource`. The callers go first, then the readers and the exports.
- **Kept recovery layer**: `state-log-index.cjs`, the `record` and `check` steps in the research workflow, `attempt` and `retryOf` on dispatch receipts, the two dispatch ceilings and their tests stay exactly as phase 007 left them.
- **Docs and contracts**: the research and review mode docs, the runtime catalogs and READMEs, the test index, the playbook index and both compiled contracts all describe the removed behavior today and are rewritten as one work package.

### Data Flow
A research run stops reading a cap before dispatch, so its iteration loop goes config, dispatch, settle the iteration record, next iteration. A Claude dispatch writes only its `.out` log and narrative. A fan-out run writes its orchestration summary without a provider block, and its finished run-index row carries the run identity and status only. Documentation flows from the source edit to the catalog and README, then to the compiled contract through `compile-command-contracts.cjs`; the drift check compares the result.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

The first table is the mandated survey output, one row per file. The second lists the files the narrower sweep misses because they say "provider cost", "cost sidecar" or `costSource` without the swept tokens. The third lists the phase 007 docs that get a note only.

### Survey inventory (44 files)

| File | Surface | Action |
|------|---------|--------|
| `.skilled/commands/deep/assets/deep-research-presentation.txt` | Command presentation | Modify: drop `maxCostReached` and the capped-run troubleshooting row |
| `.skilled/commands/deep/assets/deep-research.yaml` | Research workflow | Modify: drop the native refusal, both cost steps, three enum mentions and the cost sidecar sentence |
| `.skilled/commands/deep/assets/deep-review.yaml` | Review workflow | Modify: drop `maxCostReached` from both enum lists and the cost sidecar sentence |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Loop runner | Modify: drop `cost_usd` from the run-index row |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Loop tests | Modify: drop `cost_usd` from the row and its key list |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Research config | Modify: drop `maxCostUsd` |
| `.skilled/skills/system-deep-loop/deep-research/feature-catalog/state-management/config-management.md` | Catalog | Modify: drop `maxCostUsd` and its ledger sentence while keeping `maxDispatchAttempts` and `maxRetriesPerFocus` |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/capped-run-cost-stop.md` | Playbook scenario | Delete |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/manual-testing-playbook.md` | Playbook index | Modify: delete DR-079, change 78 to 77 and 17 to 16 |
| `.skilled/skills/system-deep-loop/deep-research/README.md` | Mode README | Modify: drop the `maxCostReached` stop row |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Mode protocol | Modify: drop Step 2e and the cost sentence in the executor table |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Mode reference | Modify: drop the ledger table row and section |
| `.skilled/skills/system-deep-loop/deep-research/SKILL.md` | Mode skill | Modify: drop the cap bullet, the ledger state file and the stop value |
| `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence-recovery.md` | Mode reference | Modify: drop `maxCostReached` from the stop template |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Mode protocol | Modify: drop the cost sidecar sentence |
| `.skilled/skills/system-deep-loop/deep-review/references/state/state-jsonl.md` | Mode reference | Modify: drop `maxCostReached` from the stop list |
| `.skilled/skills/system-deep-loop/deep-review/SKILL.md` | Mode skill | Modify: rewrite the stop paragraph without `maxCostReached` or the money-cap sentence |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-run.md` | Catalog | Modify: drop the provider cost summary block and the reader/test rows |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-salvage.md` | Catalog | Modify: drop the Provider Cost section, the readers and the test row |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/feature-catalog.md` | Catalog index | Modify: drop the provider cost explanation and the per-lineage cost table |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs` | Runtime enum | Modify: drop `maxCostReached` from the typedef and `STOP_REASONS` |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/README.md` | Runtime lib index | Modify: drop the `run-cost-budget.ts` row |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts` | Runtime module | Delete |
| `.skilled/skills/system-deep-loop/runtime/references/script-interface-contract.md` | Runtime reference | Modify: drop the `cost-budget.cjs` row, `--cost-usd` and the `cost_usd` behavior sentence |
| `.skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` | Runtime script | Modify: drop `readProviderCostUsd`, `summarizeProviderCost` and both report fields |
| `.skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs` | Runtime script | Delete |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Runtime script | Modify: drop the `sumProviderCostFromLog` import and the sidecar write |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Runtime script | Modify: drop the reader import, the per-lineage cost and the cost table |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Runtime script | Modify: drop the reader import, `runSummaryCostUsd`, the summary field and the row argument |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs` | Runtime script | Modify: drop the three cost readers and their exports |
| `.skilled/skills/system-deep-loop/runtime/scripts/README.md` | Runtime scripts index | Modify: drop the `cost-budget.cjs` row and the cost text in four other rows |
| `.skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs` | Runtime script | Modify: drop `--cost-usd`, `costUsd`, `normalizeCostUsd` and `cost_usd` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/bench-fanout-overhead.vitest.ts` | Runtime test | Modify: drop the cost type and two assertions |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Runtime test | Modify: drop the cost sidecar cases and fixtures |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-adapter-capabilities.vitest.ts` | Runtime test | Modify: drop the cost reader import, fixtures and `costSource` assertions |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit.vitest.ts` | Runtime test | Modify: drop `total_cost_usd` from the sample result event |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts` | Runtime test | Modify: drop the cost describe block, the reader import and the cost helper argument |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-provider-cost.vitest.ts` | Runtime test | Delete |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Runtime test | Modify: drop the provider summary case and the two `cost_usd` row fields |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/lifecycle-taxonomy.vitest.ts` | Runtime test | Modify: drop `maxCostReached` from the exact list |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/README.md` | Test index | Modify: drop the two deleted test rows |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts` | Runtime test | Delete |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-index.vitest.ts` | Runtime test | Modify: drop the `cost_usd` key, fixture and zero/unknown case |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts` | Runtime test | Modify: drop `cost_usd` from the row type and fixture |

### Wider sweep (files the narrower pattern misses)

| File | Surface | Action |
|------|---------|--------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Adapter record | Modify: drop `ExecutorCostSource`, `costSource` and six literals |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-config.md` | Catalog | Modify: drop the cost source from the capability record and the conformance sentence |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-merge.md` | Catalog | Modify: drop the provider cost table |
| `.skilled/skills/system-deep-loop/deep-review/feature-catalog/loop-lifecycle/executor-selection-contract.md` | Catalog | Modify: drop the cost sidecar claim |
| `.skilled/commands/deep/assets/deep-review-presentation.txt` | Command presentation | Modify: drop the cost sidecar claim |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` | Compiled contract | Regenerate with `--command deep/research --write` |
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | Compiled contract | Regenerate with `--command deep/review --write` |

### Sibling packet 007 docs (note only)

| File | Action |
|------|--------|
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/spec.md` | Add one note under the phase context that this phase removed the cost cap |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/plan.md` | Add the same one-line note in its summary |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/tasks.md` | Add the same one-line note above the cost tasks; do not change their state |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/implementation-summary.md` | Add the same one-line note in its cost paragraph |

Required inventories:
- Same-class producers: `rg -n -i "provider_cost_usd|providerCostUsd|cost_usd|costUsd|costSource|maxCostUsd|maxCostReached|costUnknown|cost-budget" .skilled/skills/system-deep-loop .skilled/commands/deep` before the first edit, and again after every work package.
- Consumers of the removed readers: `rg -n "sumProviderCostFromLog|readLineageProviderCostUsd|summarizeProviderCost" .skilled/skills/system-deep-loop` over the scripts and tests. Every caller is removed before an export.
- Consumers of the run row: `rg -n "cost_usd|--cost-usd|appendFanoutRunRow" .skilled/skills/system-deep-loop` over scripts, tests and docs.
- Matrix axes: surface (config, workflow step, runtime module, CLI, summary, sidecar, run index, adapter record, bench, catalog, playbook, README, reference, contract), artifact age (new, old with the field), and mode (research, review, loop, fan-out).
- Algorithm invariant: no code path reads a cost field after the removal, no old artifact fails because a cost field is absent or present, and the fan-out cost-unit guards are untouched.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reproduces the 44-file sweep, captures the targeted runtime and runner baselines in `scratch/baseline.txt`, and confirms the phase 007 code is present.
Implementation follows `tasks.md` in three work packages: the cap removal, the provider cost removal, and the docs, playbook and contract pass, in that order because the readers leave after their callers.
Verification reruns the sweep, the targeted vitest files, the loop runner suite, the full runtime suite, the contract drift check and strict validation, and checks that the state-log digest and retry tests did not move.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Run index without a cost field, and an old row that still has one | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts` |
| Unit | Fan-out summary without `provider_cost_usd`, and the removed writer path | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/fanout-run.vitest.ts` |
| Unit | Stop reasons without `maxCostReached`, with both YAML lists in parity | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts` |
| Unit | Dispatch without the Claude cost sidecar, retry lineage unchanged | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/dispatch-iteration.vitest.ts` |
| Unit | Adapter record without `costSource` | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts` |
| Unit | Overhead report without a provider cost field | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/bench-fanout-overhead.vitest.ts` |
| Unit | Kept digest index | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/state-log-index.vitest.ts` |
| Integration | Loop runner run-index row | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` |
| Contract | Both compiled contracts | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` |
| Regression | Whole runtime suite against the baseline | `npm --prefix .skilled/skills/system-deep-loop/runtime test` |
| Live tree | The cost sweep over both trees | `rg -l -i "provider_cost_usd|providerCostUsd|maxCostUsd|maxCostReached|costUnknown|cost-budget|run-cost-budget|cost_usd|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep` |
| Docs | Strict packet validation | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking --strict` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Deep-loop runtime vitest and its node_modules | Internal | Green in the worktree | No test can be proven |
| Phase 007 cap code present | Internal | Green | The deletion tasks have no target |
| Phases 008, 009, 011 and 012 provider cost code present | Internal | Green | The provider removal tasks have no target |
| Deep command compiler and drift check | Internal | Green | The contracts cannot be proven fresh |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A kept recovery feature (digest index or retry lineage) regresses, or an old artifact stops reading because a cost field was removed.
- **Procedure**: Revert this phase's commit. The deleted modules and docs come back with it, no stored artifact is migrated, and an old ledger left on disk needs no cleanup.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 007, 008, 009, 011 and 012 built | Implementation |
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---
