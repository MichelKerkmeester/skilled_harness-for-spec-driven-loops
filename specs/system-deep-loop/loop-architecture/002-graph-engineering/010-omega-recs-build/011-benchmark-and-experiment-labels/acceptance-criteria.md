---
title: "Acceptance Criteria: Benchmark and Experiment Labels"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "benchmark and experiment labels acceptance criteria"
  - "benchmark provenance acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels"
    last_updated_at: "2026-12-14T07:30:00Z"
    last_updated_by: "code-closeout-worker"
    recent_action: "Met all seven criteria against the built tree and closed the packet"
    next_safe_action: "None; every criterion is Met and every task is ticked"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-011-benchmark-and-experiment-labels"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Benchmark and Experiment Labels

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels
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
| AC-001 | REQ-001 | Given a v1 scenario run through the `BEHAVIOR_BENCH_SPAWN_JSON` fake leg, When the runner writes its result, Then `provenance.grader` is `script`, `evidenceClass` is `fake-executor`, `executionState` is `executed` and `scenarioSha256` equals the sha256 of the scenario file. Given no spawn override, Then `evidenceClass` is `live-provider`. Given a two-sample run cut short by `env_error`, Then the aggregate reads `executionState: "incomplete"`. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed`. Proven by T009 and CHK-020. Observed 2026-12-14: the suite printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), asserting `grader` `script`, `evidenceClass` `fake-executor` and a `scenarioSha256` equal to the scenario file's digest on the fake leg, `live-provider` from `buildProvenance` with no override (`:331`), and `executionState: "incomplete"` on both the quota-cut and the `env_error` aggregates. Citations: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1505 (the seam) and :1832 (the result object). | Met | - |
| AC-002 | REQ-002 | Given a recorder run with `--grader script --evidence-class fake-executor`, When it writes the report folder, Then `source.md` holds `Grader`, `Evidence class` and a 64-character `Scenario hash` row, and the index row equals the row the same inputs produce without the flags. Given no flags, Then both rows read `not recorded`. | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` prints five `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions) and `run-conversation-scenario.test.cjs` exits 0. Proven by T012, T027, CHK-024 and CHK-013. Observed 2026-12-14: the recorder suite printed `recorder happy path: PASS (15 assertions)`, `recorder refusals: PASS (8 assertions)`, `recorder hub reports: PASS (14 assertions)`, `recorder runner hand-off: PASS (9 assertions)` and `recorder edge cases: PASS (11 assertions)` (exit 0), the conversation runner printed `PASS conversation runner suite` (exit 0), and the recorder's diff holds no hunk inside `indexRow` or `insertIndexRow`, so the index row keeps its shape. Citation: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs:361 (the `Grader` row; the scenario hash and evidence-class rows sit beside it). | Met | - |
| AC-003 | REQ-003 | Given the experiments folder exists, When a reader opens it, Then the README states the four decision words, the hotfix exemption and the supersede rule, the template carries its eight sections and the benchmark README links the folder instead of saying there is no re-run path. | `rg -c '^## [A-Z][a-z]' .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md` prints 8, one per section and no OVERVIEW heading, and `rg -n 'experiments/' .skilled/skills/system-deep-loop/benchmark/README.md` prints its line. Proven by T013 to T015 and CHK-041. Observed 2026-12-14: the template grep printed `8`, the benchmark README printed `60:A new comparison runs under an experiment record opened from [...](./experiments/TEMPLATE.md), following the policy in [...](./experiments/README.md).`, the experiments README printed `8` lines holding the four decision words with `adopt`, `reject`, `iterate` and `inconclusive` defined at `:53` to `:56`, and `There is no re-run path` no longer appears (grep exit 1). `validate_document.py` printed `✅ VALID` on both new files. Citation: .skilled/skills/system-deep-loop/benchmark/README.md:60. | Met | - |
| AC-004 | REQ-004 | Given two result directories over the same held-out outcome fixtures with 12 graded pairs that are all challenger wins (b 12, c 0), Then `compare-variants.cjs` prints `adopt` with its counts and interval. Given a 3 to 2 split, or fewer pairs than the minimum, Then it prints `inconclusive`. Given regressions above the cap with no gain, Then it prints `reject`. Given a differing scenario hash or key version, Then it exits 2 and names the scenario. Given a row whose `outcome.split` is not `heldout`, Then it is dropped and counted. | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` prints `ℹ fail 0`. Proven by T016 to T018, CHK-022 and CHK-FIX-004. Observed 2026-12-14: `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0` (exit 0), covering adopt, reject, inconclusive, under-minimum, the zero-pair case, the regression cap, `a differing scenario hash exits 2 naming the scenario` (`:278`), `a differing key version exits 2 naming only that scenario` (`:297`), the non-heldout drop count, the skipped aggregate and the unread `-artifacts/` folder. Citation: .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs:391 (`verdict`). | Met | - |
| AC-005 | REQ-005 | Given stub executors on `PATH`, When `bench-fanout-overhead.cjs` runs with `--widths 2 --runs 1`, Then its report holds a finite overhead ratio, an integer `containment_git_contention` count, `evidenceClass: "fake-executor"` and, at this phase's close, a cost that is unknown rather than zero (phase 014 later removed `provider_cost_usd` from the overhead report and the fan-out summary, so the current report carries no cost field). Given width 9, Then the run is refused with the schema error. Given a directory ahead of the stub directory on `PATH` through `--extra-path-first`, Then the run is refused before any spawn. | From `.skilled/skills/system-deep-loop/runtime`, `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` prints its pass count with the three named cases and no failure. Proven by T019 to T021, CHK-023 and CHK-031. Observed 2026-12-14: the suite printed `Tests 4 passed (4)` (exit 0), the three task cases plus the `--keep-temp` case the review fix added, and a manual `--widths 1,2 --runs 1 --stub-latency-ms 40` run wrote `"evidenceClass": "fake-executor"`, an `overhead_ratio` of 1.5114709851551957 for width 2, `containment_git_contention_count` 0 and `provider_cost_usd` `{ "value": null, "label": "unknown" }`, so the cost was unknown rather than zero at this phase's close. Phase 014 later removed `provider_cost_usd` from the overhead report and the fan-out summary. Citation: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1127 (the concurrency schema). | Met | - |
| AC-006 | REQ-006 | Given the labels, the comparison and the overhead script exist, When a reader opens `framework.md`, the behavior-benchmark README, the reports index or the runtime scripts README, Then each names what it relies on. | `rg -c 'provenance' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` prints 3 or more and `rg -c 'compare-variants'` on the same file prints 1 or more, and `python3 .skilled/skills/sk-doc/scripts/validate_document.py` passes on each edited file. Proven by T022 to T025 and CHK-040. Observed 2026-12-14: the framework greps printed `7` and `1`, the behavior-benchmark README and tests README printed seven `compare-variants` lines between them, the reports storage rule printed `Evidence class` once at `:43`, the runtime scripts README printed its `bench-fanout-overhead.cjs` row, and `validate_document.py` printed `✅ VALID` for all eight edited or created Markdown files, with the one non-blocking `document_type_fallback` warning on `framework.md` and on `TEMPLATE.md`. Citation: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:1. | Met | - |
| AC-007 | REQ-007 | Given every work package has landed, When the suites run, Then the behavior-benchmark, comparison, recorder and runtime tests print no failure at counts at or above the baseline, and the drift check prints the same single pre-existing error and no new one. | T026 to T029 and CHK-021. Baselines: `all assertions passed`, `ℹ pass 8`, five recorder `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions), the pool suite count T004 recorded (43 at HEAD, `Tests 56 passed (56)` on the tree this phase was built on) and one `report index mismatch` line. Observed 2026-12-14: T026 printed `ℹ tests 24`, `ℹ pass 24`, `ℹ fail 0`; T028 printed `Test Files 3 passed (3)` and `Tests 341 passed (341)` with the pool at its 56 baseline; the recorder and conversation suites printed their five lines and `PASS conversation runner suite` (exit 0); the drift check exited 1 with exactly one `report index mismatch` line, the same one T005 captured. Citation: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:124. | Met | - |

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

Every criterion is met on observed evidence: the behavior-benchmark, comparison, recorder and runtime suites pass with 0 failed at or above their baselines, the drift check reports the same single pre-existing `report index mismatch` line and no new error, and strict validation prints `RESULT: PASSED`. Two items stay open and neither is this packet's: the pre-existing report index mismatch, which no phase in this parent owns, and the stale compiled-routing path at `benchmark/README.md:66`, which phase 012 owns. Both are recorded in `implementation-summary.md`.
<!-- /ANCHOR:closure -->
