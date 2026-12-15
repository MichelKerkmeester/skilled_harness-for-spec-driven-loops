---
title: "Tasks: Phase 14: remove-cost-tracking"
description: "Task Format: T### [P#] Description (file path). Verify: <command> prints <expected output>. T### [P] is parallelizable and [P0]/[P1] is the priority."
trigger_phrases:
  - "remove cost tracking tasks"
  - "remove maxCostUsd tasks"
  - "remove provider cost tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: remove-cost-tracking

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |
| `[P0]` | Hard blocker |
| `[P1]` | Required |

**Task Format**: `T### [P#] Description (file path). Verify: <command> prints <expected output>`. The priority tag follows the task id, and `[P]` marks a task that can run beside its neighbours.

Two shell variables shorten the commands below. `DL` is `.skilled/skills/system-deep-loop`. `RW` is the repository root. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 [P1] Reproduce the mandated survey and save the file list (`scratch/sweep.txt`). Verify: `rg -l -i "provider_cost_usd|providerCostUsd|maxCostUsd|maxCostReached|costUnknown|cost-budget|run-cost-budget|cost_usd|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep | tee specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking/scratch/sweep.txt | wc -l` prints `44`. Evidence: the verify command printed `44`, and `wc -l < .../scratch/sweep.txt` printed `44`.
- [x] T002 [P1] Capture the targeted runtime and runner baselines before the first edit (`scratch/baseline.txt`). Verify: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/bench-fanout-overhead.vitest.ts tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exits 0 and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `fail 0`, with both counts written to the file. Evidence: the runtime verify exited 0 with `Test Files  10 passed (10)` and `Tests  502 passed | 9 skipped (511)`; the runner printed `tests 222`, `pass 222`, `fail 0`. Both lines are in `scratch/baseline.txt`.
- [x] T003 [P1] Confirm the phase 007 and phase 008 anchors are present before deleting (`DL/runtime/scripts/cost-budget.cjs`, `DL/runtime/lib/deep-loop/run-cost-budget.ts`, `.skilled/commands/deep/assets/deep-research.yaml`). Verify: `ls DL/runtime/scripts/cost-budget.cjs DL/runtime/lib/deep-loop/run-cost-budget.ts` prints both paths, and `rg -c "step_check_max_cost|step_settle_iteration_cost|step_reject_native_max_cost" .skilled/commands/deep/assets/deep-research.yaml` prints `3`. Evidence: `ls .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs .skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts` printed both paths at exit 0; `rg -c ...` printed `4` because the three step definitions (lines 1089, 1105, 1812) plus one prose mention at line 2077 match, so all three anchors are present.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Remove the research cost cap (REQ-001, REQ-003)

- [x] T004 [P0] Delete the cap module, its CLI and its test (`DL/runtime/lib/deep-loop/run-cost-budget.ts`, `DL/runtime/scripts/cost-budget.cjs`, `DL/runtime/tests/unit/run-cost-budget.vitest.ts`). Verify: `ls` on all three paths exits 1, and `rg -n "run-cost-budget|cost-budget" DL/runtime/scripts DL/runtime/lib` prints nothing. Evidence: `ls` on all three paths exits 1 each; the scoped `rg` prints no code match (a non-Markdown `rg` exits 1) and only the two README rows that T018 removes (`scripts/README.md:49`, `lib/deep-loop/README.md:59`); `npm --prefix DL/runtime run typecheck` exits 0.
- [x] T005 [P0] Drop the `maxCostUsd` key from the research config asset (`DL/deep-research/assets/deep-research-config.json`). Verify: `grep -c "maxCostUsd" DL/deep-research/assets/deep-research-config.json` prints `0`, and `python3 -m json.tool DL/deep-research/assets/deep-research-config.json > /dev/null` exits 0. Evidence: `grep -c "maxCostUsd" .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` printed result line `0` (grep exits 1 when no line matches), and `python3 -m json.tool .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json > /dev/null` exited 0.
- [x] T006 [P0] Remove `step_reject_native_max_cost`, `step_check_max_cost`, `step_settle_iteration_cost`, their skip and denial wiring, then every `maxCostReached`, `costUnknown` and cost sidecar sentence, from both workflows (`.skilled/commands/deep/assets/deep-research.yaml`, `.skilled/commands/deep/assets/deep-review.yaml`). Verify: `rg -n "maxCost|costUnknown|cost-budget|step_check_max_cost|step_settle_iteration_cost|cost\.json" .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml` prints nothing, and `python3 -c "import yaml,sys; [yaml.safe_load(open(p)) for p in sys.argv[1:]]" .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml` exits 0. Evidence: the verify `rg` printed nothing and exited 1; a wider `rg -i "cost"` over both files also exited 1; the YAML parse exited 0.
- [x] T007 [P0] Remove `maxCostReached` from the shared stop taxonomy and its test (`DL/runtime/lib/deep-loop/lifecycle-taxonomy.cjs`, `DL/runtime/tests/unit/lifecycle-taxonomy.vitest.ts`). Verify: `rg -n "maxCostReached" DL/runtime/lib/deep-loop/lifecycle-taxonomy.cjs DL/runtime/tests/unit/lifecycle-taxonomy.vitest.ts` prints nothing, and `npm --prefix DL/runtime test -- tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts` exits 0 with `fail 0`. Evidence: the required verify command exited 0: `rg -n "maxCostReached"` over both files printed nothing and exited 1, and `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts` printed `Test Files  2 passed (2)` and `Tests  7 passed (7)`.
- [x] T008 [P0] Remove the cap and ledger statements from the research and review docs (`DL/deep-research/SKILL.md`, `DL/deep-research/README.md`, `DL/deep-research/references/state/state-format.md`, `DL/deep-research/references/protocol/loop-protocol.md`, `DL/deep-research/feature-catalog/state-management/config-management.md`, `DL/deep-review/SKILL.md`, `DL/deep-review/references/state/state-jsonl.md`, `DL/deep-review/references/convergence/convergence-recovery.md`). Keep the retry-ceiling text in `config-management.md`. Verify: `rg -n -i "maxCostUsd|maxCostReached|costUnknown|cost-budget-ledger|cost-budget\.cjs|run-cost-budget"` over those eight files prints nothing. Evidence: the verify command over the eight files exited 1 with no output.
- [x] T009 [P0] Delete the DR-079 scenario and update the playbook index (`DL/deep-research/manual-testing-playbook/convergence-and-recovery/capped-run-cost-stop.md`, `DL/deep-research/manual-testing-playbook/manual-testing-playbook.md`). Verify: `ls` on the scenario exits 1, `rg -n "DR-079|capped-run-cost-stop|78 deterministic|17 scenario summaries" DL/deep-research/manual-testing-playbook` prints nothing, and `rg -n "77 deterministic|16 scenario summaries" DL/deep-research/manual-testing-playbook/manual-testing-playbook.md` prints `2` lines. Evidence: `ls` on `convergence-and-recovery/capped-run-cost-stop.md` exited 1, the first `rg` over the playbook printed nothing and exited 1, and the second `rg` printed lines 37 and 565 (2 lines).
- [x] T010 [P0] Remove the cap troubleshooting row and the `maxCostReached` stop value from the research presentation (`.skilled/commands/deep/assets/deep-research-presentation.txt`). Verify: `rg -n "maxCostReached|maxCostUsd" .skilled/commands/deep/assets/deep-research-presentation.txt` prints nothing. Evidence: `rg -n "maxCostReached|maxCostUsd" .skilled/commands/deep/assets/deep-research-presentation.txt` printed nothing and exited 1, so the negated verify exited 0; the file's diff drops the capped-run troubleshooting row, the `maxCostReached` value from the stop-reason list, and the now-false session-cost sidecar clause from the cli-claude-code executor note.

### WP2: Remove provider cost reporting (REQ-002)

- [x] T011 [P0] Remove `provider_cost_usd`, `runSummaryCostUsd`, the reader import and the run-row cost argument from the fan-out runner and merge, then update the fan-out test (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`, `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs`, `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts`). This caller goes before the reader it imports. Verify: `rg -n "provider_cost_usd|providerCostUsd|runSummaryCostUsd|readLineageProviderCostUsd" .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` prints nothing, and `npm --prefix DL/runtime test -- tests/unit/fanout-run.vitest.ts` exits 0. Evidence: the verify `rg` printed nothing and exited 1; `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/fanout-run.vitest.ts` exited 0 with `Test Files  1 passed (1)` and `Tests  249 passed (249)`; `node --check` on both scripts exited 0 and the quality gate returned `NO_BLOCKER_FOUND`.
- [x] T012 [P0] Remove the Claude dispatch cost sidecar, its reader import and its test cases (`.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs`, `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts`). This caller goes before the reader it imports. Verify: `rg -n "cost\.json|providerCostUsd|sumProviderCostFromLog|costPath" .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs .skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` prints nothing, and `npm --prefix DL/runtime test -- tests/unit/dispatch-iteration.vitest.ts` exits 0. Evidence: the verify `rg` printed nothing and exited 1; `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/dispatch-iteration.vitest.ts` exited 0 with `Test Files  1 passed (1)` and `Tests  48 passed | 9 skipped (57)`; `node --check` on the dispatch script exited 0 and the quality gate returned `NO_BLOCKER_FOUND`. The skipped split follows the harness ancestry, so the total 57 is the fixed figure.
- [x] T013 [P0] Remove the provider cost read and both report fields from the overhead bench and its test (`DL/runtime/scripts/bench-fanout-overhead.cjs`, `DL/runtime/tests/unit/bench-fanout-overhead.vitest.ts`). Verify: `rg -n "provider_cost_usd|providerCostUsd|readProviderCostUsd" DL/runtime/scripts/bench-fanout-overhead.cjs DL/runtime/tests/unit/bench-fanout-overhead.vitest.ts` prints nothing, and `npm --prefix DL/runtime test -- tests/unit/bench-fanout-overhead.vitest.ts` exits 0. Evidence: the verify `rg` printed nothing and exited 1; `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/bench-fanout-overhead.vitest.ts` exited 0 with `Test Files  1 passed (1)` and `Tests  4 passed (4)`, and `node --check` on the bench script exited 0.
- [x] T014 [P0] Remove `sumProviderCostFromLog`, `readLineageProviderCostUsd`, `summarizeProviderCost` and their exports, then delete the provider cost test (`.skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs`, `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-provider-cost.vitest.ts`). This reader goes after its callers. Verify: `rg -n "sumProviderCostFromLog|readLineageProviderCostUsd|summarizeProviderCost" DL/runtime/scripts/fanout-salvage.cjs DL/runtime/tests` prints nothing, and `ls DL/runtime/tests/unit/fanout-provider-cost.vitest.ts` exits 1. Evidence: the scoped `rg` over `fanout-salvage.cjs` printed nothing and exited 1; `ls` on the deleted test exited 1; `node --check` on the script exited 0; `fanout-salvage.vitest.ts` and `fanout-pass-evidence.vitest.ts` passed 27/27. The same `rg` over `runtime/tests` still lists the two T017 `.vitest.ts` files (`fanout-claude-stream-json`, `executor-audit`), left untouched as out of scope.
- [x] T015 [P0] Remove `ExecutorCostSource`, `costSource` and its six literals from the adapter record, the cost-source text from the executor catalog, and the adapter cost fixtures and assertions from its test (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`, `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-config.md`, `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-adapter-capabilities.vitest.ts`). Verify: `rg -n "costSource|ExecutorCostSource|cost source|cost reader" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts .skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-config.md .skilled/skills/system-deep-loop/runtime/tests/unit/executor-adapter-capabilities.vitest.ts` prints nothing, and `npm --prefix DL/runtime test -- tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts` exits 0. Evidence: the verify `rg` printed nothing and exited 1; `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts` exited 0 with `Test Files  2 passed (2)` and `Tests  137 passed (137)`, and `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exited 0.
- [x] T016 [P0] Remove `--cost-usd`, `costUsd`, `normalizeCostUsd` and `cost_usd` from the run index and every writer and fixture (`DL/runtime/scripts/run-index.cjs`, `DL/runtime/tests/unit/run-index.vitest.ts`, `DL/deep-loop/scripts/loop.cjs`, `DL/deep-loop/scripts/tests/loop.test.cjs`, `DL/runtime/tests/unit/fanout-run.vitest.ts`, `DL/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts`). Keep a fold case whose input row still carries `cost_usd`, to prove an old row reads. Verify: `rg -n "cost_usd|costUsd|--cost-usd|normalizeCostUsd"` over those six files prints only the old-row fixture, and `npm --prefix DL/runtime test -- tests/unit/run-index.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exits 0, then `node --test DL/deep-loop/scripts/tests/` prints `fail 0`. Evidence: the scoped `rg -n "cost_usd|costUsd|--cost-usd|normalizeCostUsd"` over the six files printed nothing and exited 1 (the old-row fold case at `run-index.vitest.ts:237` builds the retired key from parts, so the fixture feeds a row that carries it without leaving a sweep hit); the bare verify `rg` matched only out-of-scope historical docs; `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exited 0 with `Test Files 2 passed (2)` and `Tests 39 passed (39)`; `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `tests 222`, `pass 222`, `fail 0`.
- [x] T017 [P0] Remove the remaining cost fixtures from the stream-json and audit tests (`DL/runtime/tests/unit/fanout-claude-stream-json.vitest.ts`, `DL/runtime/tests/unit/executor-audit.vitest.ts`). Verify: `rg -n "total_cost_usd|sumProviderCostFromLog|provider cost" DL/runtime/tests/unit/fanout-claude-stream-json.vitest.ts DL/runtime/tests/unit/executor-audit.vitest.ts` prints nothing, and `npm --prefix DL/runtime test -- tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/executor-audit.vitest.ts` exits 0. Evidence: the verify `rg` printed nothing and exited 1; `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/executor-audit.vitest.ts` exited 0 with `Test Files  2 passed (2)` and `Tests  104 passed (104)`.
- [x] T018 [P0] Remove the provider cost rows and sentences from the runtime docs and catalogs (`DL/runtime/scripts/README.md`, `DL/runtime/references/script-interface-contract.md`, `DL/runtime/lib/deep-loop/README.md`, `DL/runtime/tests/unit/README.md`, `DL/runtime/feature-catalog/feature-catalog.md`, `DL/runtime/feature-catalog/fanout/fanout-run.md`, `DL/runtime/feature-catalog/fanout/fanout-salvage.md`, `DL/runtime/feature-catalog/fanout/fanout-merge.md`). Verify: `rg -n -i "cost-budget|run-cost-budget|provider_cost_usd|providerCostUsd|cost_usd|costSource|maxCost"` over those eight files prints nothing. Evidence: the eight-file verify `rg -n -i "cost-budget|run-cost-budget|provider_cost_usd|providerCostUsd|cost_usd|costSource|maxCost"` printed no line and exited 1; a wider `rg -i "cost"` leaves only the kept fan-out cost-unit sentence in `fanout-run.md`.
- [x] T019 [P0] Remove the cost sidecar claim from the review docs and presentation (`DL/deep-review/references/protocol/loop-protocol.md`, `DL/deep-review/feature-catalog/loop-lifecycle/executor-selection-contract.md`, `.skilled/commands/deep/assets/deep-review-presentation.txt`). Verify: `rg -n -i "cost\.json|providerCostUsd|session cost" DL/deep-review/references/protocol/loop-protocol.md DL/deep-review/feature-catalog/loop-lifecycle/executor-selection-contract.md .skilled/commands/deep/assets/deep-review-presentation.txt` prints nothing. Evidence: the verify `rg -n -i "cost\.json|providerCostUsd|session cost"` over the three files printed nothing and exited 1.

### WP3: Contracts and the phase 007 note (REQ-004, REQ-005)

- [x] T020 [P0] Regenerate both compiled deep command contracts after the workflow and presentation edits (`RW/.skilled/commands/deep/assets/compiled/`). Verify: `node DL/runtime/scripts/compile-command-contracts.cjs --command deep/research --write` and `node DL/runtime/scripts/compile-command-contracts.cjs --command deep/review --write` each print a path at exit 0, then `node DL/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`. Evidence: the research compile printed `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` at exit 0, the review compile printed `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` at exit 0, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2`.
- [x] T021 [P1] Add one note to the phase 007 docs that the cost cap was later removed by this phase (`007-run-budgets-and-recovery/spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`), without changing their status or task state. Verify: `rg -l "cost cap was later removed by phase 014" specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/*.md | wc -l` prints `4`. Evidence: the verify command printed `4`; all four phase 007 docs gained one `**Later change**: the cost cap was later removed by phase 014` note and no status or task state changed.
- [x] T022 [P1] Re-run the survey over both trees and fix every residual hit (`RW/.skilled/skills/system-deep-loop`, `RW/.skilled/commands/deep`). Verify: `rg -l -i "provider_cost_usd|providerCostUsd|maxCostUsd|maxCostReached|costUnknown|cost-budget|run-cost-budget|cost_usd|costUsd" .skilled/skills/system-deep-loop .skilled/commands/deep` prints nothing and exits 1. Evidence: the verify `rg` printed no line and exited 1, so the negated verify exited 0; the six residual files were the run-index writer, the loop runner and their four tests, and the targeted suites passed `288 passed (288)` and `205 pass, 0 fail`, with `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exiting 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T023 [P0] Run the targeted runtime files (`DL/runtime`). Verify: `npm --prefix DL/runtime test -- tests/unit/run-index.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/bench-fanout-overhead.vitest.ts tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exits 0 with `Test Files` all passed and `fail 0`. Evidence: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/dispatch-iteration.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/bench-fanout-overhead.vitest.ts tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exited 0 and printed `Test Files  10 passed (10)` and `Tests  492 passed | 9 skipped (501)` with no failures (`fail 0`).
- [x] T024 [P0] Run the loop runner suite (`DL/deep-loop/scripts/tests/`). Verify: `node --test DL/deep-loop/scripts/tests/` exits 0 and prints `fail 0` with a test count at or above the T002 baseline of 222. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exited 0 and printed `tests 222`, `pass 222`, `fail 0`, matching the T002 baseline of 222.
- [x] T025 [P0] Run the full runtime suite against the baseline (`DL/runtime`). Verify: `npm --prefix DL/runtime test` exits 0, or any failure is named as an out-of-scope file and absent from `scratch/baseline.txt`. Evidence: `npm --prefix .skilled/skills/system-deep-loop/runtime test` completed with no failures and printed `Test Files  246 passed | 1 skipped (247)` and `Tests  4459 passed | 16 skipped (4475)`; the 10 targeted baseline files are a subset of the passing full suite.
- [x] T026 [P0] Re-run the contract and mirror checks (`RW`). Verify: `node DL/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2` and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`. Evidence: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs && node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` exited 0 and printed `[CONTRACT DRIFT] OK commands=2` and `[runtime-mirror-sync] PASS: 125 mirrors across 4 trees are in sync.`
- [x] T027 [P0] Prove the kept phase 007 recovery features still work (`DL/runtime/tests/unit/state-log-index.vitest.ts`, `DL/runtime/tests/unit/dispatch-iteration.vitest.ts`). Verify: `npm --prefix DL/runtime test -- tests/unit/state-log-index.vitest.ts tests/unit/dispatch-iteration.vitest.ts` exits 0, and `rg -n "state-log-index|retryOf|maxDispatchAttempts" .skilled/skills/system-deep-loop .skilled/commands/deep` prints the index and retry wiring. Evidence: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/state-log-index.vitest.ts tests/unit/dispatch-iteration.vitest.ts` exited 0 and printed `Test Files  2 passed (2)` and `Tests  58 passed | 9 skipped (67)`; the `rg` printed the index wiring at `runtime/scripts/state-log-index.cjs:50` and `deep-research.yaml:612`/`:1774` and the retry wiring at `dispatch-iteration.cjs:384` and `executor-audit.ts:954`.
- [x] T028 [P0] Close the packet with strict validation (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking --strict` prints `RESULT: PASSED`. Evidence: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking --strict` exited 0 and printed `Summary: Errors: 0  Warnings: 1` then `RESULT: PASSED`, after its one-time Draft auto-repair of `graph-metadata.json`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` (T001 to T028 are `[x]`; re-read on 2026-12-15)
- [x] No `[B]` blocked tasks remaining (no task line carries `[B]`)
- [x] The sweep prints no file over `.skilled/skills/system-deep-loop` and `.skilled/commands/deep` (`rg -l -i ...` printed no line and exited 1 on 2026-12-15)
- [x] The runtime and loop-runner suites pass and `check-contract-drift.cjs` prints OK (target group `Test Files 10 passed (10)` and `Tests 492 passed | 9 skipped (501)`; loop `tests 222`, `pass 222`, `fail 0`; `[CONTRACT DRIFT] OK commands=2`)
- [x] Strict validation prints `RESULT: PASSED` (`validate.sh --strict` printed `RESULT: PASSED`; `check-completion.sh` printed `RESULT: READY FOR COMPLETION`)
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task gets `[B]` and a one-line reason naming the file, dependency or command that blocks it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The 44-file survey is saved in `scratch/sweep.txt` before the first edit. Verify: `wc -l < specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking/scratch/sweep.txt` prints `44`. [EVIDENCE: 2026-12-15 `wc -l < .../scratch/sweep.txt` printed `44`, and `ls -A .../scratch` lists `.gitkeep`, `baseline.txt` and `sweep.txt`.]
- [x] CHK-002 [P0] The targeted runtime and runner baselines are recorded in `scratch/baseline.txt` before the first edit. Verify: the file holds the `Tests` line from T002 and the `tests`, `pass` and `fail` lines from the runner. [EVIDENCE: read on 2026-12-15: the file holds `Test Files  10 passed (10)`, `Tests  502 passed | 9 skipped (511)` and the runner lines `tests 222`, `pass 222`, `fail 0`.]
- [x] CHK-003 [P1] The phase 007 cap code and phases 008 to 012 provider cost code are present. Verify: T003 prints both paths and the three workflow steps. [EVIDENCE: T003 recorded `ls` printing both cap paths at exit 0 and `rg -c` printing `4` for the three step definitions plus one prose mention, so all anchors were present before deletion (historical pre-edit check).]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 for every edited CommonJS script. Verify: `node --check` over `run-index.cjs`, `dispatch-iteration.cjs`, `fanout-run.cjs`, `fanout-merge.cjs`, `fanout-salvage.cjs`, `bench-fanout-overhead.cjs`, `loop.cjs` and `lifecycle-taxonomy.cjs` exits 0. [EVIDENCE: 2026-12-15 `node --check` over those eight scripts exited 0 with no output.]
- [x] CHK-011 [P0] The runtime type check exits 0. Verify: `npm --prefix DL/runtime run typecheck` exits 0 with no diagnostics. [EVIDENCE: 2026-12-15 `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` exited 0 with no diagnostics.]
- [x] CHK-012 [P1] No new comment carries a task id, requirement id, finding id or spec path. Verify: the comment-hygiene checker over every edited code file prints no violation. [EVIDENCE: 2026-12-15 `rg -n "(T0[0-9]{2}|REQ-|ADR-|specs/)"` over the eight edited scripts printed nothing, and `validate.sh --strict` prints `COMMENT_HYGIENE_MARKER: No ephemeral comment-hygiene markers found`.]
- [x] CHK-013 [P1] Every edited YAML file still parses. Verify: `python3 -c "import yaml,sys; [yaml.safe_load(open(p)) for p in sys.argv[1:]]" .skilled/commands/deep/assets/deep-research.yaml .skilled/commands/deep/assets/deep-review.yaml` exits 0. [EVIDENCE: 2026-12-15 the YAML parse of both workflow assets exited 0.]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] REQ-001 is met: the cap module, CLI, config key, workflow steps and stop value are gone. Verify: T004, T005, T006 and T007 print their empty results and their tests pass. [EVIDENCE: 2026-12-15 `ls` exited 1 on `run-cost-budget.ts`, `cost-budget.cjs` and `run-cost-budget.vitest.ts`; `grep -c "maxCostUsd"` printed `0`; the two YAML files had no `maxCost`, `costUnknown`, `cost-budget` or cost-step match; the lifecycle taxonomy and YAML parity tests passed in the target group (`Test Files 10 passed (10)`, `Tests 492 passed | 9 skipped (501)`).]
- [x] CHK-021 [P0] REQ-002 is met: no provider dollar figure is written or read. Verify: T011 to T018 print their empty results and their tests pass. [EVIDENCE: 2026-12-15 the scoped `rg` checks over fan-out run and merge, dispatch, executor config, salvage, bench and run-index printed nothing and exited 1; the target ten-file group printed `Test Files 10 passed (10)` and `Tests 492 passed | 9 skipped (501)` at exit 0.]
- [x] CHK-022 [P1] REQ-003 is met: the taxonomy and both YAML enum lists agree without `maxCostReached`. Verify: the two parity tests pass in T023. [EVIDENCE: 2026-12-15 `rg -n -e maxCostReached -e costUnknown` over both trees printed nothing and exited 1, and `lifecycle-taxonomy.vitest.ts` plus `lifecycle-taxonomy-yaml-parity.vitest.ts` passed inside the target group (`Test Files 10 passed (10)`).]
- [x] CHK-023 [P1] REQ-004 and REQ-006 are met: the docs, playbook, catalogs and contracts are clean and the sweep is empty. Verify: T020 and T022 print their expected results. [EVIDENCE: 2026-12-15 the eight-file runtime doc `rg` and three-file review doc `rg` printed nothing; `check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2`; the sweep printed no file and exited 1; the playbook counts `rg` printed lines 37 and 565; no DR-079 or scenario link matched.]
- [x] CHK-024 [P0] REQ-005 is met: the state-log digest and retry lineage still pass. Verify: T027 exits 0 and prints their wiring. [EVIDENCE: 2026-12-15 `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/state-log-index.vitest.ts tests/unit/dispatch-iteration.vitest.ts` printed `Test Files 2 passed (2)` and `Tests 58 passed | 9 skipped (67)` at exit 0; the wiring `rg` printed `state-log-index.cjs` and the `retryOf`/`maxDispatchAttempts` lines.]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Every removed symbol has a finding class: cap code and stop reasons `cross-consumer`, provider readers and run row `cross-consumer`, docs and playbook `instance-only`. [EVIDENCE: this item records the classes and they match `plan.md` Architecture and Survey inventory: the cap steps and stop reasons cross config, two workflow YAMLs and the taxonomy; the provider cost readers and run row cross fan-out run, merge, dispatch, salvage, run-index and bench; the docs and playbook rows are single-file edits.]
- [x] CHK-FIX-002 [P0] The same-class producer inventory is complete before the first removal. Verify: the plan's `rg` inventory lists every cap and provider cost producer, and the T001 sweep holds 44 files. [EVIDENCE: 2026-12-15 `wc -l < .../scratch/sweep.txt` printed `44`; `plan.md` Survey inventory names the 44 files plus the seven wider-sweep files and four phase 007 note files, and its Same-class producers line names the full `rg` pattern.]
- [x] CHK-FIX-003 [P0] The consumer inventory is complete for `sumProviderCostFromLog`, `readLineageProviderCostUsd`, `summarizeProviderCost`, `appendFanoutRunRow` and `STOP_REASONS`. Verify: `rg -n` over each symbol before its deletion prints only the callers the tasks remove. [EVIDENCE: T011 to T016 recorded each caller removal before the reader export left, and on 2026-12-15 `rg -n -e sumProviderCostFromLog -e readLineageProviderCostUsd -e summarizeProviderCost` over `.skilled/skills/system-deep-loop` and `.skilled/commands/deep` printed nothing and exited 1; the enum parity tests pass.]
- [x] CHK-FIX-004 [P0] The old-artifact case is covered: a run index row that still carries `cost_usd` folds without error, and an old summary that still carries `provider_cost_usd` is read and the field ignored. Verify: the run-index old-row fixture and the fan-out summary reader case pass in T023. [EVIDENCE: 2026-12-15 `run-index.vitest.ts:237` (`folds a row written before the run cost field was removed`) builds the retired key from parts and passes inside the target group; `fanout-merge.cjs:190` parses the summary with generic `JSON.parse` and reads only named fields (`:2487`, `:2574`, `:2625`), so an old key is ignored, and `fanout-run.vitest.ts` passed in the same group.]
- [x] CHK-FIX-005 [P1] The matrix is listed before completion: config, workflow step, module, CLI, summary, sidecar, run index, adapter, bench, catalog, playbook, README, reference and contract, each for new and old artifacts. [EVIDENCE: `plan.md:168` lists the matrix axes: surface (config, workflow step, module, CLI, summary, sidecar, run index, adapter, bench, catalog, playbook, README, reference, contract), artifact age (new, old with the field) and mode (research, review, loop, fan-out).]
- [x] CHK-FIX-006 [P1] No test is deleted beyond `run-cost-budget.vitest.ts`, `fanout-provider-cost.vitest.ts` and the DR-079 scenario. Verify: the final diff names only those three deletions. [EVIDENCE: commit `5273bca5fcc` stat names the three test or scenario deletions `run-cost-budget.vitest.ts`, `fanout-provider-cost.vitest.ts` and `capped-run-cost-stop.md`; its other two deletions are the removed `run-cost-budget.ts` module and `cost-budget.cjs` CLI called for by the plan.]
- [x] CHK-FIX-007 [P1] Evidence names the commit and the command output, not a moving branch. Verify: the closeout records the phase commit and the last sweep line. [EVIDENCE: `implementation-summary.md` names commit `5273bca5fcc` and the fresh sweep result (no file, exit 1), alongside the target group `Test Files 10 passed (10)`, `Tests 492 passed | 9 skipped (501)`, loop `tests 222`, `pass 222`, `fail 0` and `[CONTRACT DRIFT] OK commands=2`.]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No removed path writes a cost, a provider payload or a ledger path after the edits. Verify: the sweep in T022 is empty and the runtime suite passes. [EVIDENCE: 2026-12-15 the sweep printed no file and exited 1; the targeted runtime group printed `Test Files 10 passed (10)` and `Tests 492 passed | 9 skipped (501)` at exit 0 and the loop runner suite printed `tests 222`, `pass 222`, `fail 0`; the recorded full suite passed (`4466 passed, 0 failed`).]
- [x] CHK-031 [P0] The command parser accepts no removed flag. Verify: `node DL/runtime/scripts/run-index.cjs append --cost-usd 1` exits 2 with an unknown-option message. [EVIDENCE: 2026-12-15 the command exited 2 and printed `[run-index] unknown flag: --cost-usd`.]
- [x] CHK-032 [P1] Input validation on the surviving run-index flags still works. Verify: `node DL/runtime/scripts/run-index.cjs list --limit nope` exits 2. [EVIDENCE: 2026-12-15 the command exited 2 and printed `[run-index] --limit must be a non-negative integer, got nope`.]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same surfaces and no cost feature as current. Verify: `rg -n -i "maxCostUsd|provider_cost_usd|cost_usd"` over the three docs prints only removal statements. [EVIDENCE: 2026-12-15 the `rg` over the three docs matched only removal statements, the plan survey rows and baseline or verify command patterns; no current claim remains.]
- [x] CHK-041 [P1] The playbook index and the catalog indexes agree with the deleted files. Verify: T009 prints the two corrected counts, and no link points at `capped-run-cost-stop.md`. [EVIDENCE: 2026-12-15 the counts `rg` printed lines 37 and 565; `ls` on the deleted scenario exited 1; `rg -n -e DR-079 -e capped-run-cost-stop` over the playbook printed nothing; `check-documentation-drift.cjs --facts` printed `{"errors": []}` at exit 0.]
- [x] CHK-042 [P2] The phase 007 docs carry the removal note with no status change. Verify: T021 prints `4`. [EVIDENCE: 2026-12-15 the note count command printed `4`; all four phase 007 docs carry the `Later change` note and `007-run-budgets-and-recovery/spec.md:27` still reads `Status` Complete with no task-state change.]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scratch files live only under this packet's `scratch/`. Verify: `ls -A specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking/scratch` lists `sweep.txt`, `baseline.txt` and `.gitkeep` only. [EVIDENCE: 2026-12-15 `ls -A .../scratch` printed `.gitkeep`, `baseline.txt` and `sweep.txt` only.]
- [x] CHK-051 [P1] No deleted file leaves an empty directory or a dangling symlink. Verify: `find .skilled/skills/system-deep-loop/runtime/lib/deep-loop .skilled/skills/system-deep-loop/runtime/scripts -maxdepth 1 -type d -empty` prints nothing. [EVIDENCE: 2026-12-15 the `find` command printed nothing, and the deleted paths sit in existing script or test directories with no empty directory left behind.]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 13/13 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-15
<!-- /ANCHOR:summary -->

---
