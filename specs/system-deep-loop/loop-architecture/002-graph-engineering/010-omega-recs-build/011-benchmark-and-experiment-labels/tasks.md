---
title: "Tasks: Benchmark and Experiment Labels"
description: "Ordered tasks for the six work packages. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "benchmark and experiment labels tasks"
  - "benchmark provenance tasks"
  - "compare variants tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Benchmark and Experiment Labels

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Three shell variables shorten the commands below. `BB` is `.skilled/skills/system-deep-loop/shared/behavior-benchmark`. `REC` is `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts`. `RT` is `.skilled/skills/system-deep-loop/runtime`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the four study rows this phase builds resolve (`../../009-omega-study/research/research.md`). Verify: `rg -c '^\| R(18|29|30|46) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4. Evidence: the command printed `4` (exit 0).
- [x] T002 Check that the dependencies installed in the worktree for sk-doc, system-spec-kit and the deep-loop runtime load (`package.json` in each root). Verify: `node REC/tests/record-playbook-run.test.cjs` prints five `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions). Evidence: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` printed `recorder happy path: PASS (15 assertions)`, `recorder refusals: PASS (8 assertions)`, `recorder hub reports: PASS (14 assertions)`, `recorder runner hand-off: PASS (9 assertions)` and `recorder edge cases: PASS (11 assertions)` (exit 0), so the sk-doc dependencies load.
- [x] T003 Record the behavior-benchmark baseline (`BB/tests/`). Verify: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed` and `node --test BB/tests/behavior-bench-run-git-timeout.test.cjs BB/tests/behavior-bench-run-markers.test.cjs` prints `ℹ pass 8` and `ℹ fail 0`. Evidence: the runner suite printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0) and the two `node:test` files printed `ℹ tests 8`, `ℹ pass 8`, `ℹ fail 0` (exit 0).
- [x] T004 Record the runtime baseline (`RT/tests/unit/fanout-pool.vitest.ts`). Verify: from `RT`, `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts` prints its pass count and no failure, recorded in this task, because phase 008 adds cases to this file before this phase. Evidence: from `.skilled/skills/system-deep-loop/runtime`, the run printed `Test Files  1 passed (1)` and `Tests  56 passed (56)` (exit 0). The baseline this phase carries is 56, not the 43 the spec recorded at HEAD, because phase 008 landed its pool cases first.
- [x] T005 Capture the drift check's pre-existing error verbatim (`RT/scripts/check-documentation-drift.cjs`). Verify: `node RT/scripts/check-documentation-drift.cjs` exits 1 with exactly one `report index mismatch` line. Evidence: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exited 1, `grep -c 'report index mismatch'` on its output printed `1`, and the line names nine report folders against an index holding five.
- [x] T006 Confirm phase 010's landed `outcome` fields in the scorer module 010 adds (`BB/outcome-score.cjs`). Verify: `rg -n 'keyId|keyVersion|split|gainFraction' BB/outcome-score.cjs` prints the four fields. Evidence: `rg -n 'keyId|keyVersion|split|gainFraction' .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs` printed `keyId` at `390`, `keyVersion` at `391`, `split` at `392` and `gainFraction` at `745` (exit 0).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Runner provenance (REQ-001)

- [x] T007 Add and export `buildProvenance` returning `grader`, `evidenceClass`, `executionState` and `scenarioSha256` (`BB/behavior-bench-run.cjs`). Verify: `node -e "console.log(typeof require('./BB/behavior-bench-run.cjs').buildProvenance)"` prints `function`. Evidence: `node -e "console.log(typeof require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs').buildProvenance)"` printed `function` (exit 0).
- [x] T008 Spread `provenance` into the result object in `runOnce` and the aggregate in `runSamples` for v1 and v2 (`BB/behavior-bench-run.cjs`). Verify: `rg -c 'provenance' BB/behavior-bench-run.cjs` prints 3 or more. Evidence: `rg -c 'provenance' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` printed `3`; the block is written in `runOnce` before the sample-fields spread and in the `runSamples` aggregate, so both schema versions carry it.
- [x] T009 Add the fake-leg, live-default and incomplete-sample assertions (`BB/tests/behavior-bench-run.test.cjs`). Verify: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed`. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), covering the fake-leg labels and scenario hash, the live `buildProvenance` default, a run cut short at 1/2 samples by a quota rejection and a 2/2 run whose second sample is `env_error`.

### WP2: Recorder labels through sk-doc (REQ-002)

- [x] T010 [P] Add `--grader` and `--evidence-class` to `parseArgs` and `usage` (`REC/record-playbook-run.cjs`). Verify: `node REC/record-playbook-run.cjs --help` prints both flags. Evidence: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --help | grep -c -e '--grader' -e '--evidence-class'` → `2` (exit 0).
- [x] T011 [P] Add the `Grader`, `Evidence class` and `Scenario hash` rows to `renderSource`, hashing the sorted scenario files the run recorded (`REC/record-playbook-run.cjs`). Verify: `rg -c 'Scenario hash|Evidence class' REC/record-playbook-run.cjs` prints 2 or more. Evidence: `rg -c 'Scenario hash|Evidence class' .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs` → `2` (exit 0).
- [x] T012 [P] Assert the rows, the `not recorded` default and the unchanged index row (`REC/tests/record-playbook-run.test.cjs`). Verify: `node REC/tests/record-playbook-run.test.cjs` prints five `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions) and `node REC/tests/run-conversation-scenario.test.cjs` exits 0. Evidence: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs && node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` → `recorder happy path: PASS (15 assertions)`, `recorder refusals: PASS (8 assertions)`, `recorder hub reports: PASS (14 assertions)`, `recorder runner hand-off: PASS (9 assertions)`, `recorder edge cases: PASS (11 assertions)`, `PASS conversation runner suite` (exit 0).

### WP3: Experiment policy (REQ-003)

- [x] T013 [P] Write the policy, the hotfix exemption and the record naming rule (`.skilled/skills/system-deep-loop/benchmark/experiments/README.md`). Verify: `rg -c 'adopt|reject|iterate|inconclusive' .skilled/skills/system-deep-loop/benchmark/experiments/README.md` prints 4 or more. Evidence: `test $(rg -c 'adopt|reject|iterate|inconclusive' .skilled/skills/system-deep-loop/benchmark/experiments/README.md) -ge 4 && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/benchmark/experiments/README.md` → `✅ VALID: .skilled/skills/system-deep-loop/benchmark/experiments/README.md` (exit 0).
- [x] T014 [P] Write the template sections (`.skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md`). Verify: `rg -c '^## (Question|Evidence class|Allowed claim|Non-claim|Owner|Reproduction|Result|Decision)' .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md` prints 8. Evidence: `test $(rg -c '^## (Question|Evidence class|Allowed claim|Non-claim|Owner|Reproduction|Result|Decision)' .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md) -eq 8 && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md` → `✅ VALID: .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md` with `Total issues: 1` (the non-blocking `document_type_fallback` warning) (exit 0).
- [x] T015 [P] Replace the dead-end re-run sentence with a pointer to `experiments/` and keep the frozen baseline statement (`.skilled/skills/system-deep-loop/benchmark/README.md`). Verify: `rg -n 'experiments/' .skilled/skills/system-deep-loop/benchmark/README.md` prints one line or more and `rg -q 'There is no re-run path' .skilled/skills/system-deep-loop/benchmark/README.md` exits 1. Evidence: `rg -n 'experiments/' .skilled/skills/system-deep-loop/benchmark/README.md && ! rg -q 'There is no re-run path' .skilled/skills/system-deep-loop/benchmark/README.md && rg -q 'TEMPLATE.md' .skilled/skills/system-deep-loop/benchmark/README.md && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/benchmark/README.md` → `60:A new comparison runs under an experiment record opened from [`experiments/TEMPLATE.md`](./experiments/TEMPLATE.md), following the policy in [`experiments/README.md`](./experiments/README.md).` and `✅ VALID: .skilled/skills/system-deep-loop/benchmark/README.md`, `Total issues: 0` (exit 0).

### WP4: Paired comparison (REQ-004)

- [x] T016 Create `loadResults`, `pairResults`, `primaryMetric` and `verdict`, requiring `wilsonInterval` from `../../deep-loop/scripts/trial-stats.cjs`, with a CLI taking `--incumbent`, `--challenger`, `--min-pairs`, `--z` and `--max-regressions` (`BB/compare-variants.cjs`). Verify: `node --check BB/compare-variants.cjs` exits 0 and `rg -n 'function wilsonInterval' BB/compare-variants.cjs` prints nothing. Evidence: `node --check .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs && ! rg -n 'function wilsonInterval' .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs` printed nothing and exited 0, and `rg -n "require\('../../deep-loop/scripts/trial-stats.cjs'\)" .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs` printed its single import line.
- [x] T017 Refuse a pair whose scenario hash, key id or key version differs with exit 2 naming the scenario, and drop ungraded, void, non-heldout and incomplete rows with a count (`BB/compare-variants.cjs`). Verify: `node --test BB/tests/compare-variants.test.cjs` prints `ℹ fail 0`. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` printed `ℹ pass 13` and `ℹ fail 0` (exit 0) at the build commit, with the hash and key-version cases asserting exit 2 and stderr naming `rvb-scenario-01` and `rvb-scenario-02`, and the drop case asserting `dropped` 3. Re-ran at closeout on the fixed tree: `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0` (exit 0), the three extra cases being the leg-collision refusal and the malformed-file report the review fix added.
- [x] T018 Cover adopt, reject, inconclusive, under-minimum and the two refusals, and check that a non-heldout row is dropped and counted and that a result directory holding a phase 010 `-artifacts/` folder with a JSON file reads only the `*.result.json` files, with synthetic result files (`BB/tests/compare-variants.test.cjs`). Verify: `node --test BB/tests/compare-variants.test.cjs` prints `ℹ fail 0` with 6 tests or more. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` printed `ℹ tests 13`, `ℹ pass 13`, `ℹ fail 0` (exit 0) at the build commit, covering adopt, reject, inconclusive, under-minimum, the zero-pair case, the regression cap, both refusals, the drop count, the skipped aggregate and the unread `-artifacts/` folder. Re-ran at closeout: `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0` (exit 0).

### WP5: Fan-out overhead benchmark (REQ-005)

- [x] T019 [P] Create the script that writes stub executors and runs `--runs` fresh children per width (`RT/scripts/bench-fanout-overhead.cjs`). It accepts `--widths <csv>` (default `1,2,4,8`, and width 1 always runs first as the baseline), `--runs <n>`, `--stub-latency-ms <ms>` and `--out <file>` (default a file in the run's temp directory). Before each spawn it checks that the child env's first PATH entry is its stub directory, and an `--extra-path-first <dir>` test hook exists to prove the refusal. Verify: `node --check RT/scripts/bench-fanout-overhead.cjs` exits 0. Evidence: `node --check .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` printed nothing and exited 0, and `node .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs --widths 1,2 --runs 2 --stub-latency-ms 40 --out /tmp/bench-overhead-manual.json` printed its per-run lines and exited 0 with ratio `1.3768813967489464` for width 2.
- [x] T020 [P] Read wall time, lineage `duration_ms`, `containment_git_contention` events and `provider_cost_usd` into the report and label it `fake-executor` (`RT/scripts/bench-fanout-overhead.cjs`). Verify: `rg -c 'containment_git_contention|provider_cost_usd|fake-executor' RT/scripts/bench-fanout-overhead.cjs` prints 3 or more. Evidence: `rg -c 'containment_git_contention|provider_cost_usd|fake-executor' .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` printed `9`, and the manual run's report held `"evidenceClass": "fake-executor"`, `"containment_git_contention_count": 0` and `"provider_cost_usd": { "value": null, "label": "unknown" }`. Amended after phase 014: phase 014 removed `provider_cost_usd` from the overhead report and the fan-out summary, so the report carries no cost field and the same verify grep now prints `5`, from `containment_git_contention` and `fake-executor` alone.
- [x] T021 [P] Add the two-lineage stub test, the refused width 9 test and the refused PATH test and list the file in `SERIAL_FILES` (`RT/tests/unit/bench-fanout-overhead.vitest.ts`, `RT/vitest.config.ts`). Verify: from `RT`, `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` prints its pass count and no failure, with the three named cases among them. Amended at closeout: the task said `3 passed`, and the run prints `4 passed` because the review fix added a `--keep-temp` case to the same file. Evidence: from `.skilled/skills/system-deep-loop/runtime`, `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` printed `Tests 4 passed (4)` (exit 0) at closeout, covering `runs the width 1 baseline then two stub lineages and writes the report`, `refuses width 9 with the fan-out schema error`, `refuses a run whose PATH does not lead with the stub directory` and `keeps the temp root and the report written into it when --keep-temp is passed`; the build-time run printed `Tests 3 passed (3)` (exit 0) before that fourth case landed. The full gate `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts` printed `Test Files 3 passed (3)` and `Tests 341 passed (341)` (exit 0), and `rg -n bench-fanout-overhead RT/vitest.config.ts` printed `21:  'tests/unit/bench-fanout-overhead.vitest.ts',`.

### WP6: Docs (REQ-006)

- [x] T022 Define the four labels, state that `provenance.grader` labels the rubric scorer while phase 010's `outcome.grader` labels the outcome scorer, amend the v1 identity rule and add the variant comparison paragraph to the rerun policy (`BB/framework.md`). Verify: `rg -c 'provenance|compare-variants' BB/framework.md` prints 3 or more. Evidence: `test $(rg -c 'provenance|compare-variants' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md) -ge 3 && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` → `✅ VALID: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md`, `Total issues: 1` (the non-blocking `document_type_fallback` warning), count 8 (exit 0).
- [x] T023 List `compare-variants.cjs` and its test command, and list `compare-variants.test.cjs` with what it covers and its run command (`BB/README.md`, `BB/tests/README.md`). Verify: `rg -n 'compare-variants' BB/README.md BB/tests/README.md` prints two lines or more. Evidence: `test $(rg -n 'compare-variants' .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md | wc -l) -ge 2 && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` printed `✅ VALID` and `Total issues: 0` for both files (exit 0), the grep printing six lines.
- [x] T024 Say in the storage rule that a run's labels live in its `source.md` (`.skilled/skills/system-deep-loop/benchmark/reports/README.md`). Verify: `rg -n 'Evidence class' .skilled/skills/system-deep-loop/benchmark/reports/README.md` prints one line. Evidence: `test $(rg -c 'Evidence class' .skilled/skills/system-deep-loop/benchmark/reports/README.md) -eq 1 && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/benchmark/reports/README.md` → `✅ VALID: .skilled/skills/system-deep-loop/benchmark/reports/README.md`, `Total issues: 0` (exit 0).
- [x] T025 Describe the overhead script and its opt-in use (`RT/scripts/README.md`). Verify: `rg -n 'bench-fanout-overhead' RT/scripts/README.md` prints one line or more. Evidence: `rg -n 'bench-fanout-overhead' .skilled/skills/system-deep-loop/runtime/scripts/README.md && python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-deep-loop/runtime/scripts/README.md` printed the new `| \`bench-fanout-overhead.cjs\` |` row at `39:` followed by `✅ VALID: .skilled/skills/system-deep-loop/runtime/scripts/README.md` and `Total issues: 0` (exit 0). Amended at closeout: the check emits exactly one error on the built tree, the `report index mismatch` line T005 and T029 capture, so the earlier five-line note names no error that survives; the DQI score of 82 is that run's record.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T026 Rerun the behavior-benchmark tests (`BB/tests/`). Verify: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed` and `node --test BB/tests/behavior-bench-run-git-timeout.test.cjs BB/tests/behavior-bench-run-markers.test.cjs BB/tests/compare-variants.test.cjs` prints `ℹ fail 0`. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), and `node --test` over the three files printed `ℹ tests 24`, `ℹ pass 24`, `ℹ fail 0` (exit 0), at or above the T003 baseline of 8 plus 8 plus 8.
- [x] T027 Rerun the recorder tests (`REC/tests/`). Verify: `node REC/tests/record-playbook-run.test.cjs` prints five `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions) and `node REC/tests/run-conversation-scenario.test.cjs` exits 0. Evidence: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` printed the five named `PASS` lines at 15, 8, 14, 9 and 11 assertions (exit 0); `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` printed `PASS conversation runner suite` and exited 0 after its tmux run.
- [x] T028 Rerun the runtime tests this phase touches (`RT/tests/unit/`). Verify: from `RT`, `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/bench-fanout-overhead.vitest.ts` prints no failed test and a pool count at or above the count T004 recorded. Evidence: from `.skilled/skills/system-deep-loop/runtime`, the run printed `Test Files  3 passed (3)` and `Tests  341 passed (341)` with no failed test (exit 0). The pool file alone printed `Tests 56 passed (56)` in T004 and the group's 341 is 56 pool, 281 runner and 4 overhead cases, so the pool count sits at the baseline T004 recorded.
- [x] T029 Rerun the drift check and the document validator (`RT/scripts/check-documentation-drift.cjs`). Verify: the drift check prints the same single `report index mismatch` line as T005 and `python3 .skilled/skills/sk-doc/scripts/validate_document.py` passes on each edited Markdown file. Evidence: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exited 1 with `grep -c 'report index mismatch'` printing `1`, the same line T005 captured. `validate_document.py` printed `✅ VALID` for all eight edited or created Markdown files: `framework.md` (`Total issues: 1`, the non-blocking `document_type_fallback` warning), the behavior-benchmark `README.md` (0), its `tests/README.md` (0), `experiments/README.md` (0), `experiments/TEMPLATE.md` (1, the same warning), `benchmark/README.md` (0), `benchmark/reports/README.md` (0) and `runtime/scripts/README.md` (0), plus `runtime/tests/unit/README.md` that the review fix touched.
- [x] T030 Close the packet with a strict validation run (`011-benchmark-and-experiment-labels`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels --strict` prints `RESULT: PASSED`. Evidence: the command printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED` on the closed tree, and `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels` printed `Summary: 27/27 items (100%)` and `RESULT: READY FOR COMPLETION`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` — T001 to T030 are ticked with the command and its result on each line.
- [x] No `[B]` blocked tasks remaining — no task in this packet carries `[B]`.
- [x] Each new behavior holds a happy path and an edge case in its suite — provenance: the fake leg labels a run `fake-executor` and the aggregate cut short by `env_error` reads `incomplete` (`behavior-bench-run.test.cjs`); recorder: the flags write their rows and absent flags write `not recorded` (`record-playbook-run.test.cjs`); comparison: 12 challenger wins return `adopt` and a differing key version exits 2 (`compare-variants.test.cjs`); overhead: the two-lineage run writes its report and width 9 and a non-leading `PATH` are both refused (`bench-fanout-overhead.vitest.ts`).
- [x] Every suite in T026 to T028 passes and strict validation prints `RESULT: PASSED` — T026 records 24 of 24, T027 the five recorder lines plus the conversation suite, T028 341 of 341, and T030 records `RESULT: PASSED` with `RESULT: READY FOR COMPLETION` from the completion check.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` rows R18, R29, R30 and R46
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

A blocked task keeps its `[B]` marker and the command that refused it. No task starts until phases 003, 008 and 010 are built, and the parent spec (`../spec.md`, Build Order) holds the full order. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The four study rows resolve: T001 prints 4. [EVIDENCE: T001 printed `4`, exit 0.]
- [x] CHK-002 [P0] The design choices are recorded: `rg -c 'ADR-00[1-5]' spec.md` prints 5 or more. [EVIDENCE: `rg -c 'ADR-00[1-5]'` over this packet's `spec.md` printed `6`, exit 0, ADR-001 to ADR-005 in the Rule Decisions table plus one reference in an out-of-scope row.]
- [x] CHK-003 [P1] The baselines are recorded before the first edit: T003, T004 and T005 hold their outputs. [EVIDENCE: T003 records `all assertions passed` and `ℹ pass 8`; T004 records `Tests 56 passed (56)`; T005 records the exit-1 drift run with one `report index mismatch` line. All three sit on the tree the first edit was made on.]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Each edited or created script parses: `node --check` exits 0 on `BB/behavior-bench-run.cjs`, `BB/compare-variants.cjs`, `REC/record-playbook-run.cjs` and `RT/scripts/bench-fanout-overhead.cjs`. [EVIDENCE: four `node --check` runs, each exit 0, the last chained print reading `all-four-parse-ok`.]
- [x] CHK-011 [P0] No code comment carries a task id, finding id, recommendation id or spec path: `rg -n 'T0[0-9]{2}|REQ-|R(18|29|30|46)\b|specs/' BB/compare-variants.cjs RT/scripts/bench-fanout-overhead.cjs` prints nothing. [EVIDENCE: the grep printed nothing and exited 1.]
- [x] CHK-012 [P1] The new scripts use `node:` built-ins only: `rg -n 'require\(' BB/compare-variants.cjs` prints only `node:` modules and the one relative require of `../../deep-loop/scripts/trial-stats.cjs`. [EVIDENCE: three hits, `node:fs` at `:15`, `node:path` at `:16` and `../../deep-loop/scripts/trial-stats.cjs` at `:18`.]
- [x] CHK-013 [P1] The recorder's index functions are untouched: `git diff -- REC/record-playbook-run.cjs` shows no hunk inside `indexRow` or `insertIndexRow`. [EVIDENCE: the working tree carries no recorder change, so the check runs on `git log -p dde3fa97673^..dde3fa97673 -- <recorder>`; its five hunks sit in the imports, `usage`, `parseArgs`, `hashScenarioFiles` and `renderSource`, plus the `planRun` fields, and the only `indexRow` text is an unchanged context line in `planRun`. No hunk opens either function body.]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-001 holds: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the provenance assertions. [EVIDENCE: T026 printed `behavior-bench-run.test.cjs: all assertions passed`, exit 0, and the suite asserts the fake-leg labels and scenario hash, the live `buildProvenance` default at `:331`, and both incomplete aggregates.]
- [x] CHK-021 [P0] AC-007 holds: T026 to T028 print no failure and counts at or above the baseline. [EVIDENCE: T026 24 of 24 against a baseline of 24, T027 the five recorder lines plus the conversation suite, T028 341 of 341 with the pool at its T004 count of 56; every run exited 0.]
- [x] CHK-022 [P1] AC-004 holds: `node --test BB/tests/compare-variants.test.cjs` prints `ℹ fail 0`. [EVIDENCE: `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0`, exit 0.]
- [x] CHK-023 [P1] AC-005 holds: from `RT`, `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` prints `3 passed`. [EVIDENCE: it printed `Tests 4 passed (4)` at closeout, exit 0, the three task-named cases plus the `--keep-temp` case the review fix added; see the T021 amendment.]
- [x] CHK-024 [P1] AC-002 holds: `node REC/tests/record-playbook-run.test.cjs` prints five `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions). [EVIDENCE: the five lines printed at 15, 8, 14, 9 and 11 assertions, exit 0.]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement names its study row: `rg -n 'REQ-00[1-5]' spec.md` prints each with its R id. [EVIDENCE: the grep printed `:148` to `:158`, where REQ-001 opens with `R18.`, REQ-002 with `R18.`, REQ-003 with `R30.`, REQ-004 with `R29.` and REQ-005 with `R46.`; the sixth hit at `:111` is an out-of-scope row naming another phase's REQ.]
- [x] CHK-FIX-002 [P0] Every result writer carries provenance: `rg -n 'provenance' BB/behavior-bench-run.cjs` prints the `runOnce` and `runSamples` writes. [EVIDENCE: three hits: the helper's doc comment at `:1431`, `provenance: buildProvenance({` at `:1836` inside `runOnce` (opens `:1469`) and `:1929` inside `runSamples` (opens `:1870`).]
- [x] CHK-FIX-003 [P0] Every result consumer was read before the edit: the consumer inventory in `plan.md` lists each `schemaVersion` reader. [EVIDENCE: `plan.md:91` holds the inventory command `rg -n "result.json|schemaVersion" .skilled/skills/system-deep-loop .skilled/skills/sk-doc/sk-create-benchmark`; running it over `*.cjs`, `*.ts` and `*.mjs` outside the test trees resolves to one writer, `behavior-bench-run.cjs:1248` and `:1329`, and no other benchmark result reader, because `compare-variants.cjs` reads named `outcome` and `provenance` fields and never `schemaVersion`. The block is additive, so no reader rejects it.]
- [x] CHK-FIX-004 [P0] The comparison refuses mismatched inputs: `compare-variants.test.cjs` holds the hash and key version refusal cases. [EVIDENCE: `a differing scenario hash exits 2 naming the scenario` at `:278` and `a differing key version exits 2 naming only that scenario` at `:297`, both passing in the 16-case run.]
- [x] CHK-FIX-005 [P1] The matrix axes are listed: `rg -n 'Matrix axes' plan.md` prints one line. [EVIDENCE: printed `plan.md:94`.]
- [x] CHK-FIX-006 [P1] The fake seam is detected from the environment the runner reads: the test sets `BEHAVIOR_BENCH_SPAWN_JSON` and also runs `buildProvenance` with it unset. [EVIDENCE: the suite passes `BEHAVIOR_BENCH_SPAWN_JSON` in its fake-leg and sample runs from `:370` onwards, and `:331` calls `buildProvenance` with no override and asserts `live-provider`.]
- [x] CHK-FIX-007 [P2] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit the closing note names. [EVIDENCE: `git log -1 --format=%H` printed `2945cd75d71eb4ef617426dd94b9a284018bcc63`, the hash `implementation-summary.md` names as the built tree this closeout verified.]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No outcome key content reaches a result or a report: `rg -n 'outcome-keys' BB/compare-variants.cjs BB/behavior-bench-run.cjs` prints no new read of the key tree from this phase. [EVIDENCE: `compare-variants.cjs` prints nothing; the three `behavior-bench-run.cjs` hits at `:213`, `:886` and `:1760` are phase 010's key loading, which `git blame` attributes to `70f589c766ec` and `f988a3fac665`, both before this phase's `dde3fa97673`. This phase's new files read no key content.] The `outcome-keys/` tree is staged out of the checkout for a run, so the key tree is absent from the checkout during a spawn.
- [x] CHK-031 [P0] The overhead script cannot reach a real executor: `bench-fanout-overhead.vitest.ts` holds the refusal when the stub directory does not lead `PATH`. [EVIDENCE: `refuses a run whose PATH does not lead with the stub directory` at `:127` passes in the four-case run.]
- [x] CHK-032 [P1] No credential name or value is written to the overhead report: `rg -n 'API_KEY|TOKEN' RT/scripts/bench-fanout-overhead.cjs` prints nothing. [EVIDENCE: the grep printed nothing and exited 1.]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The framework names the labels and the comparison: T022 prints 3 or more. [EVIDENCE: T022 printed `8`, exit 0, and `validate_document.py` printed `✅ VALID` with its one non-blocking warning.]
- [x] CHK-041 [P1] The benchmark README points at the experiments folder: T015 prints its line. [EVIDENCE: T015 printed `benchmark/README.md:60` naming `experiments/TEMPLATE.md` and `experiments/README.md`, and the file no longer carries `There is no re-run path`.]
- [x] CHK-042 [P2] The runtime scripts README names the overhead script: T025 prints its line. [EVIDENCE: `rg -c 'bench-fanout-overhead'` printed `1` and `validate_document.py` printed `✅ VALID` with `Total issues: 0`.]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Overhead runs write only to a temp directory: `git status --porcelain` lists no file outside the files in `spec.md` after a run. [EVIDENCE: after `node .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs --widths 1,2 --runs 1 --stub-latency-ms 40 --out /tmp/bench-overhead-011.json` exited 0, `git status --porcelain` held only modified packet documents and zero lines outside `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/`; the run wrote its temp root under the system temp directory and its report to the `--out` path.]
- [x] CHK-051 [P1] Each new test sits beside the suite it extends: `ls BB/tests RT/tests/unit` lists `compare-variants.test.cjs` and `bench-fanout-overhead.vitest.ts`. [EVIDENCE: both paths resolve: `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` and `.skilled/skills/system-deep-loop/runtime/tests/unit/bench-fanout-overhead.vitest.ts`.]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 2 | 2/2 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->

---
