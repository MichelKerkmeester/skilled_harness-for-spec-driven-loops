---
title: "Implementation Summary"
description: "Every benchmark result now says who graded it, whether a live model or a fake leg produced it and which scenario bytes it read, two hub versions can be compared on the same held-out fixtures with a paired verdict, and an opt-in script measures what running more lineages at once costs."
trigger_phrases:
  - "benchmark and experiment labels implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels"
    last_updated_at: "2026-12-14T07:30:00Z"
    last_updated_by: "code-closeout-worker"
    recent_action: "Closed the packet against the built tree and recorded the observed verification"
    next_safe_action: "None; every task and criterion is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "decision-record.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-011-benchmark-and-experiment-labels"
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
| **Spec Folder** | 011-benchmark-and-experiment-labels |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A benchmark result can no longer be mistaken for something it is not. Every result and aggregate carries a `provenance` block naming its grader, its evidence class, its execution state and the hash of the scenario bytes it read, so a fake-executor run and a run cut short by a quota rejection both say so in their own file. Two hub versions can now be compared on the same held-out fixtures and come back `adopt`, `reject` or `inconclusive` with the pair counts and the interval behind the call, and an opt-in script measures what running 1, 2, 4 or 8 lineages at once actually costs.

### Phase 11: benchmark-and-experiment-labels

The behavior-benchmark runner gained one pure helper, `buildProvenance`, and spreads its four labels into the result object `runOnce` builds and the aggregate `runSamples` builds, for schema v1 and v2. `grader` is always `script`, because the runner's own scorer is what judges. `evidenceClass` is `fake-executor` when `BEHAVIOR_BENCH_SPAWN_JSON` is set and `live-provider` otherwise, which closes the gap where a stubbed leg still reported the requested leg. `executionState` is `incomplete` for a result whose bucket is `env_error`, and for an aggregate whose `samplesCompleted` falls below `samplesRequested` or whose samples hold an `env_error`. `scenarioSha256` hashes the scenario file once per result.

The sk-doc recorder now accepts `--grader` and `--evidence-class` and writes `Grader`, `Evidence class` and `Scenario hash` rows into each run's `source.md`. The hash covers the recorded scenario files in sorted path order, so an edit to any of them changes it, and a flag the run leaves out renders `not recorded`. `indexRow` and `insertIndexRow` were not touched, so the report index row keeps its bytes.

`benchmark/experiments/` holds the policy and the decision template. A comparison that would justify a runtime change to the hub needs one record with a question, an evidence class, the allowed claim and its non-claim, an owner, a reproduction, a result and a decision of `adopt`, `reject`, `iterate` or `inconclusive`. A fix for a failing test or a crash needs none, a decided record is never edited, and a new record supersedes an old one by name. The benchmark README now points at that folder instead of ending at "There is no re-run path".

`compare-variants.cjs` pairs two result directories by scenario, sample index and leg, keeps only pairs where both sides are graded, held out and executed, and refuses with exit 2 when the scenario hash or the outcome key version differs. It drops ungraded, void, non-held-out and incomplete rows with a count, skips aggregate files, never descends into phase 010's `-artifacts/` folders, and reports a directory that holds two legs of one scenario as an ambiguous pair rather than guessing. Its Wilson interval comes from phase 003's `trial-stats.cjs`; the file keeps no copy. The primary metric is `recall` for the review and research families and `gainFraction` for the loop family.

`bench-fanout-overhead.cjs` writes stub executor binaries, builds a temporary spec folder and fan-out config, and spawns the real `fanout-run.cjs` once per width and run. It accepts `--widths`, `--runs`, `--stub-latency-ms`, `--out`, `--extra-path-first` and `--keep-temp`, refuses a width above 8 with the schema error, and refuses to spawn unless its stub directory leads the child's `PATH`. Its report carries wall time, the summed lineage `duration_ms`, the overhead ratio against width 1, the `containment_git_contention` count and `evidenceClass: "fake-executor"`. At this phase's close it also carried a `provider_cost_usd` that stayed `unknown` when the summary had none; phase 014 later removed `provider_cost_usd` from the overhead report and the fan-out summary, so the current report carries no cost field.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modified | `buildProvenance` and the `provenance` block in `runOnce` and `runSamples` |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | Modified | Fake-leg, live-default and incomplete-sample provenance assertions |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs` | Created | `loadResults`, `pairResults`, `primaryMetric`, `verdict` and the CLI over two result directories |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs` | Created | Adopt, reject, inconclusive, under-minimum, the refusals and the drop counts |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` | Modified | The four labels, the amended v1 identity rule and the variant comparison rule |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md` | Modified | Lists the new tool and its test command |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` | Modified | Lists `compare-variants.test.cjs`, what it covers and how to run it |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs` | Modified | `--grader`, `--evidence-class` and the computed `Scenario hash` row |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` | Modified | The new rows, the `not recorded` default and the unchanged index row |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/SKILL.md` | Modified | Documents both flags in the two save commands and how the rows are filled |
| `.skilled/skills/system-deep-loop/benchmark/experiments/README.md` | Created | The experiment policy, the hotfix exemption and the record naming rule |
| `.skilled/skills/system-deep-loop/benchmark/experiments/TEMPLATE.md` | Created | The eight-section decision record |
| `.skilled/skills/system-deep-loop/benchmark/README.md` | Modified | Points at `experiments/` instead of closing at the dead-end sentence |
| `.skilled/skills/system-deep-loop/benchmark/reports/README.md` | Modified | Says a run's labels live in its `source.md`, not the index table |
| `.skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` | Created | Stub-executor overhead benchmark with the `PATH` guard and the report writer |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/bench-fanout-overhead.vitest.ts` | Created | The two-lineage report, the refused width, the refused `PATH` and `--keep-temp` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/README.md` | Modified | Lists the overhead test beside its suite |
| `.skilled/skills/system-deep-loop/runtime/vitest.config.ts` | Modified | Adds the overhead test to `SERIAL_FILES` |
| `.skilled/skills/system-deep-loop/runtime/scripts/README.md` | Modified | Describes the overhead script and its opt-in use |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, `deep-review.contract.markdown` | Modified | Recompiled contract digests for the two assets the phase touched |
| This packet's `spec.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md` and `graph-metadata.json` | Modified | Status, task evidence, criteria evidence, summary and generated metadata |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Six work packages ran in the order `plan.md` set, after setup recorded the baselines. Provenance went first because the comparison and the overhead report both read its labels. The recorder edit followed through sk-doc, in its own commit, with the index row held still. The experiments policy, the comparison tool and the overhead benchmark came next, in parallel where they did not touch each other, and the framework and README updates went last so they describe what the code does.

The build landed as `dde3fa97673` and the review gaps closed in `324c6767dac`. The review found a real pairing defect: two legs of one scenario collided on the same key and one row was silently dropped, so pairs are now keyed by leg as well as scenario and sample, a `reject` verdict respects the minimum-pairs floor an `adopt` verdict already did, and a malformed result file is reported with its file name. The same fix made the overhead script clean its temp root on every path, added `--keep-temp` for inspection, and brought the sk-doc SKILL page, the framework, the unit test index and this packet's criteria in line with the recorder's real output.

Closeout reran every suite in `plan.md` section 5 on `2945cd75d71eb4ef617426dd94b9a284018bcc63`, the tree these documents describe. All suites printed 0 failed at or above the setup baseline. The drift check still exits 1 with the same single `report index mismatch` line it printed before the first edit, which is a pre-existing defect no phase in this parent owns, and `validate_document.py` passes on every edited or created Markdown file.

The closeout edited documents only. No production file changed after `324c6767dac`, and no check revealed a code defect to record as open.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One `provenance` block on v1 and v2 results, with the v1 identity rule amended | All sixteen current RSB and RVB scenarios are v1, so a v2-only block would label none of them |
| Rows in each run's `source.md` instead of new index columns | The recorder inserts rows under any `Executed \| Folder \|` header in every skill's index, so a new column would break every other index |
| Paired sign rule over the Wilson interval | Only held-out, graded and executed pairs may speak to a change: adopt when the pair count reaches the minimum and the lower bound of challenger wins clears 0.5 inside the regression cap, reject when the upper bound falls below 0.5 or the cap is passed with no gain, inconclusive otherwise |
| The experiment policy lives under `benchmark/experiments/` | A template for every skill in sk-create-benchmark has no second consumer yet |
| Drive the full `fanout-run.cjs` path with stub binaries | It pays the spawn, gateway and containment costs a real run pays, while an in-process pool measures only the pool and live executors spend money. The report is labelled `fake-executor` for exactly that reason |
| Refuse an ambiguous pair rather than pick a side | A directory holding two legs of one scenario has no single counterpart, and picking the first would compare one leg's score with another leg's |
| Keep `provenance.grader` fixed at `script` | The runner's own scorer is what grades its results; a reader must not be able to label a judge-scored run as script-graded, so the recorder's flag defaults to `not recorded` instead of guessing |
| Rewrite two acceptance-table regex cells without an alternation pipe | The completion checker splits each criterion row on every pipe, so an escaped alternation shifted the status column and made a met row read as unmet. The two cells now use two greps each and prove the same thing |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | PASS: `behavior-bench-run.test.cjs: all assertions passed`, exit 0 |
| `node --test` over `behavior-bench-run-git-timeout.test.cjs`, `behavior-bench-run-markers.test.cjs` and `compare-variants.test.cjs` | PASS: `ℹ tests 24`, `ℹ pass 24`, `ℹ fail 0`, exit 0 |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/record-playbook-run.test.cjs` | PASS: five `PASS` lines at 15, 8, 14, 9 and 11 assertions, exit 0 |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` | PASS: `PASS conversation runner suite`, exit 0 |
| From `.skilled/skills/system-deep-loop/runtime`, `npx vitest run --no-coverage tests/unit/bench-fanout-overhead.vitest.ts` | PASS: `Tests 4 passed (4)`, exit 0 (the task expected 3; the review fix added `--keep-temp`) |
| From the runtime folder, `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/bench-fanout-overhead.vitest.ts` | PASS: `Test Files 3 passed (3)`, `Tests 341 passed (341)`, exit 0; the pool alone is 56, its T004 baseline |
| `node .skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs --widths 1,2 --runs 1 --stub-latency-ms 40 --out /tmp/bench-overhead-011.json` | PASS: exit 0, width 2 ratio `1.5114709851551957`, `evidenceClass` `fake-executor`, contention count 0, `provider_cost_usd` `{ "value": null, "label": "unknown" }` at this phase's close (the report file was a temp artifact and has been removed; phase 014 later removed `provider_cost_usd` from the overhead report and the fan-out summary) |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` | The pre-existing failure, unchanged: exit 1 with exactly one `report index mismatch` line |
| `python3 .skilled/skills/sk-doc/scripts/validate_document.py` on the eight edited or created Markdown files | PASS: `✅ VALID` on each; `framework.md` and `TEMPLATE.md` carry the one non-blocking `document_type_fallback` warning, the rest report 0 |
| `node --check` on the four touched scripts | PASS: four runs, each exit 0 |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh … --strict` | PASS: `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh …` | PASS: `27/27 items (100%)`, `RESULT: READY FOR COMPLETION` |
<!-- /ANCHOR:verification -->

---

## Deviations From The Plan

1. **The runtime baseline is 56, not 43.** The spec recorded the pool suite at 43 tests at HEAD, and phase 008 landed its pool cases before this phase started, so T004 records `Tests 56 passed (56)` as the number every later run is held against. No test was removed to reach it.
2. **Two test counts grew after the build.** T017 and T018 named 13 comparison cases and T021 named 3 overhead cases. The review fix added the leg-collision and malformed-file cases to the comparison suite and the `--keep-temp` case to the overhead suite, so the closing runs print 16 and 4. The task lines carry both counts and the reason.
3. **Two acceptance-table regex cells were rewritten.** `AC-003` and `AC-006` carried an alternation regex with escaped pipes. The completion checker splits each row on every pipe, so the escaped pipes shifted its status column and a met row read as unmet. The cells now use pipe-free greps that prove the same counts, and `check-completion.sh` reads all seven rows as `Met`.
4. **Several cited line numbers moved.** The criteria cited `behavior-bench-run.cjs:1254` and `:1498`, `record-playbook-run.cjs:351` and `executor-config.ts:1045`. The files grew while this phase and its neighbours landed, so the citations now name the current lines (`:1505` and `:1832`, `:361`, `:1127`), each re-checked against the final file.
5. **The measured-behavior block was re-probed.** `spec.md` opened with the pre-build probe that showed no provenance field and no `experiments` folder. It now records the closing observations, because a Complete packet whose own measurement says the feature is missing is worse than no measurement.

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The report index mismatch is still open and is not this packet's.** `check-documentation-drift.cjs` exits 1 because its link regex does not match the recorder's `./folder/README.md` link form, so nine report folders sit outside the index. No phase in `010-omega-recs-build` owns that fix; until one does, treat the drift check as red by default and read its single line before assuming a new error.
2. **A comparison needs 12 held-out graded pairs and the starter fixtures do not reach that alone.** Four samples of three fixtures get there. Below the minimum, `compare-variants.cjs` prints `inconclusive` with its pair count, which is the honest answer rather than a weak signal.
3. **The overhead report measures runner overhead only.** Stub executors pay spawn, gateway and containment costs, and they show no real provider latency or contention, so `provider_cost_usd` stayed `unknown` at this phase's close (phase 014 later removed `provider_cost_usd` from the overhead report and the fan-out summary, leaving no cost field) and the `containment_git_contention` count stays 0 by construction. Do not quote these numbers as a concurrency recommendation.
4. **No live-provider overhead run exists.** It spends money, so it waits for an experiment record opened from `benchmark/experiments/TEMPLATE.md`.
5. **The stale compiled-routing path at `benchmark/README.md:66` is phase 012's.** Its REQ-002 named-path rule and its Files to Change row own that correction, and this phase deliberately left it alone.
6. **`compare-variants.cjs` reads `outcome` results only.** A process scenario with no `outcome` section has no held-out measure to pair, so a pass bucket is not a found-versus-planted signal and the tool refuses to treat one as such.
<!-- /ANCHOR:limitations -->

---
