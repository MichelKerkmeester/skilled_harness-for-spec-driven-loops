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
    last_updated_at: "2026-12-13T08:00:00Z"
    last_updated_by: "plan-worker"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-benchmark-and-experiment-labels"
      parent_session_id: null
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a v1 scenario run through the `BEHAVIOR_BENCH_SPAWN_JSON` fake leg, When the runner writes its result, Then `provenance.grader` is `script`, `evidenceClass` is `fake-executor`, `executionState` is `executed` and `scenarioSha256` equals the sha256 of the scenario file. Given no spawn override, Then `evidenceClass` is `live-provider`. Given a two-sample run cut short by `env_error`, Then the aggregate reads `executionState: "incomplete"`. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` (T009, CHK-020). Citations: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1254 and .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1498. | Unmet | - |
| AC-002 | REQ-002 | Given a recorder run with `--grader script --evidence-class fake-executor`, When it writes the report folder, Then `source.md` holds `Grader`, `Evidence class` and a 64-character `Scenario hash` row, and the index row equals the row the same inputs produce without the flags. Given no flags, Then both rows read `not recorded`. | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` prints five `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions) and `run-conversation-scenario.test.cjs` exits 0 (T012, CHK-024, CHK-013). Citation: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs:351. | Unmet | - |
| AC-003 | REQ-003 | Given the experiments folder exists, When a reader opens it, Then the README states the four decision words, the hotfix exemption and the supersede rule, the template carries its eight sections and the benchmark README links the folder instead of saying there is no re-run path. | `rg -c '^## (Question\|Evidence class\|Allowed claim\|Non-claim\|Owner\|Reproduction\|Result\|Decision)' .skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md` prints 8 and `rg -n 'experiments/' .skilled/skills/system-deep-loop/benchmark/README.md` prints its line (T013 to T015, CHK-041). Citation: .skilled/skills/system-deep-loop/benchmark/README.md:58. | Unmet | - |
| AC-004 | REQ-004 | Given two result directories over the same held-out outcome fixtures with 12 graded pairs that are all challenger wins (b 12, c 0), Then `compare-variants.cjs` prints `adopt` with its counts and interval. Given a 3 to 2 split, or fewer pairs than the minimum, Then it prints `inconclusive`. Given regressions above the cap with no gain, Then it prints `reject`. Given a differing scenario hash or key version, Then it exits 2 and names the scenario. Given a row whose `outcome.split` is not `heldout`, Then it is dropped and counted. | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` prints `ℹ fail 0` (T016 to T018, CHK-022, CHK-FIX-004). | Unmet | - |
| AC-005 | REQ-005 | Given stub executors on `PATH`, When `bench-fanout-overhead.cjs` runs with `--widths 2 --runs 1`, Then its report holds a finite overhead ratio, an integer `containment_git_contention` count, `evidenceClass: "fake-executor"` and a cost that is unknown rather than zero. Given width 9, Then the run is refused with the schema error. Given a directory ahead of the stub directory on `PATH` through `--extra-path-first`, Then the run is refused before any spawn. | From `.skilled/skills/system-deep-loop/runtime`, `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` prints `3 passed` (T019 to T021, CHK-023, CHK-031). Citation: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1045. | Unmet | - |
| AC-006 | REQ-006 | Given the labels, the comparison and the overhead script exist, When a reader opens `framework.md`, the behavior-benchmark README, the reports index or the runtime scripts README, Then each names what it relies on. | `rg -c 'provenance\|compare-variants' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` prints 3 or more and `python3 .skilled/skills/sk-doc/scripts/validate_document.py` passes on each edited file (T022 to T025, CHK-040). | Unmet | - |
| AC-007 | REQ-007 | Given every work package has landed, When the suites run, Then the behavior-benchmark, comparison, recorder and runtime tests print no failure at counts at or above the baseline, and the drift check prints the same single pre-existing error and no new one. | T026 to T029 and CHK-021. Baselines: `all assertions passed`, `ℹ pass 8`, five recorder `PASS` lines (happy path 15, refusals 8, hub reports 14, runner hand-off 9, edge cases 11 assertions), the pool suite count T004 recorded (43 at HEAD, more after phase 008) and one `report index mismatch` line. | Unmet | - |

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

No work package is built yet. AC-001 is unmet and the later rows depend on its labels.
<!-- /ANCHOR:closure -->
