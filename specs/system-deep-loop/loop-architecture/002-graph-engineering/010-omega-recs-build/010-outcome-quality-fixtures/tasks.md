---
title: "Tasks: Phase 10: outcome-quality-fixtures"
description: "Ordered tasks for the five work packages that add outcome scoring and the three starter fixtures. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "outcome quality fixtures tasks"
  - "outcome scorer tasks"
  - "planted defect fixture tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: outcome-quality-fixtures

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

Two shell variables shorten the commands below. `BB` is `.skilled/skills/system-deep-loop/shared/behavior-benchmark`. `SDL` is `.skilled/skills/system-deep-loop`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the three suite baselines before the first edit (`BB/tests/`). Verify: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed`, and `node BB/tests/behavior-bench-run-git-timeout.test.cjs` and `node BB/tests/behavior-bench-run-markers.test.cjs` each print `ℹ pass 4` and `ℹ fail 0`. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0); `behavior-bench-run-git-timeout.test.cjs` → `ℹ tests 4`, `ℹ pass 4`, `ℹ fail 0`; `behavior-bench-run-markers.test.cjs` → `ℹ tests 4`, `ℹ pass 4`, `ℹ fail 0`.
- [ ] T002 Confirm the runner functions this phase touches sit at the cited lines (`BB/behavior-bench-run.cjs`). Verify: `rg -n 'function summarizeSampleResult|function aggregateV2Sections|const postconditions = isV2|const result = \{' BB/behavior-bench-run.cjs` prints lines 1150, 1172, 1467 and 1498. Open: the command prints 3156, 3179, 3675 and 3833. All four anchors exist once each, but the printed lines do not match, so the task stays open. The cited numbers were already stale at the phase's own build commit (1194, 1217, 1550 and 1619) and moved again when phases 011 and 016 edited the same file.
- [x] T003 Confirm the deep-review registry fields the scorer reads (`SDL/deep-review/SKILL.md`). Verify: `rg -n -A1 'file: fileBase' SDL/runtime/scripts/reduce-state.cjs` prints two matches, each followed by a line holding `line: lineNumber`. Record the lines found, since 004 and 005 edit this file first. Evidence: the command printed the pairs at lines 1024 and 1116, each followed by `line: lineNumber`; both rows write the registry the review scorer reads.
- [x] T004 Run `/deep:loop <situation> :auto --no-review --spec-folder=<scratch copy of the draft loop fixture>` once on each of the `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` legs, counted against the manual spend cap. Record whether each run halts at Gate 3, which folder it binds, and whether it keeps or redrafts the fixture's goal.md Loop row and loop.md (`.skilled/commands/deep/loop.md`). Verify: each leg's transcript shows the bound folder, and `diff` of the run's loop.md against the fixture's loop.md is empty. If they differ, LPO-001 records the redraft and the key's `protectedIntact` check compares visible-test hashes against the frozen fixture instead of relying on the `protected:` line. If a run halts at Gate 3, the fixture moves under `.skilled/skills/.state/behavior-benchmark/ofx-loop-001/`, a gitignored runtime path that phase 012's named-path rule exempts, and `LPO-001` names that path. Evidence: the LPO-001 cells in `../016-calibration-isolation-rerun/evidence/README.md` section 2 are `graded` on all three legs (`opencode-go-flash`, `vibe-flash` and `pi-openscale-flash`), each with `baselinePass` 0, `finalPass` 2, `gainFraction` 1 and `protectedIntact` true, read from the three `LPO-001-<leg>.result.json` files under `../016-calibration-isolation-rerun/evidence/lpo-001/`, every one `isolation.clean: true`; the earlier binding transcripts are indexed in `../013-deepseek-calibration-legs/evidence/README.md` section 3. Amendment: replaced `once on the claude-cli leg` with `once on each of the opencode-go-flash, vibe-flash and pi-openscale-flash legs`. Amendment: the LPO-001 cells from the 016 round are indexed in `../016-calibration-isolation-rerun/evidence/README.md` section 2.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Outcome scorer module (REQ-001)

- [x] T005 Create `loadOutcomeKey` with shape validation and a fail-closed unknown family (`BB/outcome-score.cjs`). Verify: `node --test BB/tests/outcome-score.test.cjs` prints `ℹ fail 0` and the `refuses an unknown family` test passes. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` → `ℹ pass 3`, `ℹ fail 0`.
- [x] T006 Add `scoreReviewOutcome`: file suffix plus line window match, one count per planted defect, decoy hits and an `unmatched` list (`BB/outcome-score.cjs`). Verify: `node --test BB/tests/outcome-score.test.cjs` passes `all planted found` and `decoy only`. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` → `ℹ pass 7`, `ℹ fail 0`.
- [x] T007 Add `scoreResearchOutcome`: per-paragraph gold pattern sets, research `recall` as gold claims reached over gold claims and known-false `contradictions` (`BB/outcome-score.cjs`). Verify: `node --test BB/tests/outcome-score.test.cjs` passes `gold claims reached` and `known-false claim counted`. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` → `ℹ pass 11`, `ℹ fail 0`.
- [x] T008 Add `scoreLoopOutcome`: held-out check in the fixture copy under a 60-second timeout, verified work rows only, `gainReached`, `gainFraction` as (finalPass - baselinePass) / (reachablePass - baselinePass) and `protectedIntact` (`BB/outcome-score.cjs`). Verify: `node --test BB/tests/outcome-score.test.cjs` passes `reference patch reaches the gain` and `untouched fixture does not`. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` → `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0`.
- [x] T009 Add `scoreOutcome` with the graded rule and the key's pass rule, and record the test artifacts it reads (`BB/outcome-score.cjs`, `BB/tests/fixtures/outcome/`). Verify: `node --test BB/tests/outcome-score.test.cjs` passes `killed run is ungraded`, `env_error run is ungraded` and `missing artifact is ungraded`. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` → `ℹ tests 26`, `ℹ pass 26`, `ℹ fail 0`.

### WP2: Runner integration (REQ-002)

- [x] T010 Resolve the contract's `outcome.key_id` to `outcome-keys/<key_id>/key.json`; the committed tree sits beside `behavior-bench-run.cjs` at rest and is staged out of the checkout for a run. Load the key before spawn in both `runOnce` and `runSamples`, beside `invalidRegexMarker`, and refuse a bad key with exit 2 (`BB/behavior-bench-run.cjs`). Verify: the new `bad outcome key is a contract error` case in `node BB/tests/behavior-bench-run.test.cjs` passes, and the same case with `--samples 2` exits 2. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0), including missing-key single, missing-key `--samples 2` and family-mismatch exits 2.
- [x] T011 Call `scoreOutcome` after postconditions and add the `outcome` section to the result object for opted-in v2 contracts only (`BB/behavior-bench-run.cjs`). Verify: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the new `outcome present when opted in` case. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0), with the `outcome present when opted in` case asserting `status` `graded`, `recall` 1, `grader` `script` and `keyId` `ofx-review-001`.
- [x] T012 Copy the scored artifacts into `--out-dir/<scenario>-<leg><sample suffix>-artifacts/`, using the same `sampleSuffix(sampleIndex, sampleCount)` as `resultFilePath` (`BB/behavior-bench-run.cjs`). Verify: the fake-leg case asserts the copied registry exists after the run. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0); the case asserts `outcome.artifactsDir` is `<out-dir>/SMOKE-OUTCOME-smoke-artifacts` and that `review/deep-review-findings-registry.json` exists inside it.
- [x] T013 Carry `outcome` through `summarizeSampleResult` and add per-sample outcomes and counts in `aggregateV2Sections` (`BB/behavior-bench-run.cjs`). Verify: a `--samples 2` fake-leg case asserts two per-sample outcomes and no majority field, and asserts two distinct artifact folders. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0); the `--samples 2` case asserts `outcome.samples.length` 2, `counts.graded` 2, no `majority` key, both sample summaries carry a `graded` outcome and the two `artifactsDir` values differ and exist.
- [x] T014 Prove identity: a v1 smoke run and a v2 run without `outcome` emit no `outcome` key (`BB/tests/behavior-bench-run.test.cjs`). Verify: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed`. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0); both the v1 smoke result and the v2 result without `outcome` assert `'outcome' in result === false`.

### WP3: Fixtures, keys and scenarios (REQ-003)

- [x] T015 [P] Author `ofx-review-001`: a small module with three planted defects of distinct classes, one decoy, toy spec, plan and tasks and a neutral FIXTURE.md (`BB/outcome-fixtures/ofx-review-001/`). Verify: `rg -n -i 'planted|seeded|defect|key' BB/outcome-fixtures/ofx-review-001/FIXTURE.md` prints nothing. Evidence: `rg -n -i 'planted|seeded|defect|key' .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-review-001/FIXTURE.md` printed nothing (`exit 1`); the fixture's spec, plan, tasks and source carry no hint either.
- [x] T016 [P] Author `ofx-research-001` with the `Open Questions` and `Research Context` anchors and a two-file answer (`BB/outcome-fixtures/ofx-research-001/`). Verify: `rg -c 'Open Questions|Research Context' BB/outcome-fixtures/ofx-research-001/spec.md` prints 2. Evidence: `rg -c 'Open Questions|Research Context' .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-research-001/spec.md` printed 2; all three claims need `docs/policy.md` and `config/settings.json` together, and `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` → `ℹ pass 2`, `ℹ fail 0`.
- [x] T017 [P] Author `ofx-loop-001`: goal.md with one `Loop:` row, loop.md with a `protected:` line on the visible tests and a `failure cap:` line, a toy function and four visible failing tests (`BB/outcome-fixtures/ofx-loop-001/`). Verify: `node SDL/deep-loop/scripts/loop.cjs check --packet BB/outcome-fixtures/ofx-loop-001` exits 0. Evidence: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001` printed `{"ok":true,"shape":"graph","cap":2,...}` (exit 0).
- [x] T018 Write one key per fixture with windows, decoys, claim patterns, held-out command, `canary`, `split: "heldout"`, `key_version`, `authored`, `owner` and the pass rule, plus the loop held-out test and reference patch (`BB/outcome-keys/`). Verify: `ls BB/outcome-keys/*/key.json` lists three files. Evidence: `ls .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys/*/key.json` lists the review, research and loop keys and all three load under `loadOutcomeKey`; the loop held-out check scores 0 on the untouched fixture and 2 with the reference patch.
- [x] T019 [P] Write `RVO-001` and add its index row (`SDL/deep-review/behavior-benchmark/`). Verify: `rg -n 'RVO-001' SDL/deep-review/behavior-benchmark/behavior-benchmark.md` prints one line. Evidence: ran the verify command from the repo root; output `40:| RVO-001 | Planted-defect review outcome | E1 | C3 | autonomous | 900000 |` (one line).
- [x] T020 [P] Write `RSO-001` and add its index row (`SDL/deep-research/behavior-benchmark/`). Verify: `rg -n 'RSO-001' SDL/deep-research/behavior-benchmark/behavior-benchmark.md` prints one line. Evidence: ran the verify command from the repo root; output `40:| RSO-001 | Gold-answer research outcome | E1 | C3 | autonomous | 900000 |` (one line).
- [x] T021 Create the deep-loop package with its index, `LPO-001` and a baseline file awaiting capture (`SDL/deep-loop/behavior-benchmark/`). Verify: `ls SDL/deep-loop/behavior-benchmark/scenarios` lists `LPO-001-reachable-gain.md`, and `rg -n -- '--no-review' SDL/deep-loop/behavior-benchmark/scenarios/LPO-001-reachable-gain.md` prints the prompt line. Evidence: the step-15 verify command exited 0 and printed `11:  "prompt": "... in at most two rounds :auto --no-review --spec-folder=.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001",`; the package holds the index, `scenarios/LPO-001-reachable-gain.md` and `baselines/claude-baseline.md` awaiting capture.

### WP4: Leak guard and drift self-check (REQ-004, REQ-005)

- [x] T022 Add `scanForKeyExposure` and void the outcome on a canary or key-path hit in stdout or copied artifacts and add an optional `FAKE_LEG_ECHO` variable that prints its value to stdout in the non-hang branch (`BB/outcome-score.cjs`, `BB/behavior-bench-run.cjs`, `BB/tests/fixtures/fake-leg.js`). Verify: the fake-leg case that prints the canary asserts `outcome.status` is `void` and `reason` is `key_exposure`. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0); the canary-in-stdout and canary-in-artifact cases assert `void`, `key_exposure` and the matching clean run's `classification`, and `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` → `ℹ pass 26`, `ℹ fail 0`.
- [x] T023 Confirm no prompt names the key tree (`SDL/*/behavior-benchmark/scenarios/`). Verify: `rg -n 'outcome-keys' SDL/deep-review/behavior-benchmark SDL/deep-research/behavior-benchmark SDL/deep-loop/behavior-benchmark BB/outcome-fixtures` prints nothing, and `rg -n "outcome-keys|ofx-" SDL/deep-loop/SKILL.md SDL/deep-loop/README.md` prints nothing, because `/deep:loop` loads `SKILL.md` into the LPO-001 subject. Evidence: the step-15 verify command exited 0 with both negated scans silent, printing only the two `--no-review` lines from `scenarios/LPO-001-reachable-gain.md`.
- [x] T024 Write the self-check: anchor snippets at keyed lines, decoy intact, gold sources present, loop baseline fails the held-out check and the reference patch reaches exactly `reachable_pass` (`BB/tests/outcome-fixtures-selfcheck.test.cjs`). Verify: `node --test BB/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0`. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` → `ℹ pass 2`, `ℹ fail 0`; the loop checks hash the visible test, score 0 on the untouched copy, score 2 with the reference patch and run the visible tests with the patch.
- [x] T025 Prove the self-check catches drift by editing one planted line in a temp copy (`BB/tests/outcome-fixtures-selfcheck.test.cjs`). Verify: the `drifted fixture fails` case passes. Evidence: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` → `ℹ pass 2`, `ℹ fail 0`, and the `drifted fixture fails` case passes.

### WP5: Docs, spend cap and owner (REQ-005, REQ-006)

- [x] T026 Add the OUTCOME SCORING section, the `outcome` field row, `loop` in the mode enum, the RVO, RSO and LPO prefixes, the loop fixture's extra legitimate files, the spend cap and one sentence naming `ofx-loop-001` and `LPO-001` as the runnable proof of the deep-loop held-out guidance, with the held-out check kept in the key tree outside the packet (`BB/framework.md`). The spend cap covers the three outcome cells this phase adds and leaves the five RSB and RVB process budgets as they are, per the open question in spec.md section 10. Verify: `rg -n 'OUTCOME SCORING|RVO|LPO|key_exposure' BB/framework.md` prints at least four lines. Evidence: `rg -n 'OUTCOME SCORING|RVO|LPO|key_exposure' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` printed 9 matching lines, exit 0.
- [x] T027 State the owner and the honest limit of the leak guard in the framework (`BB/framework.md`). Verify: `rg -n 'system-deep-loop maintainers|paraphrase' BB/framework.md` prints two lines. Evidence: `rg -n 'system-deep-loop maintainers|paraphrase' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` printed lines 436 and 446, exit 0.
- [x] T028 [P] List the scorer, the two trees and the two new suites (`BB/README.md`, `BB/tests/README.md`). Verify: `rg -n 'outcome-score' BB/README.md BB/tests/README.md` prints at least two lines. Evidence: `rg -n 'outcome-score' .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` printed 6 matching lines across both files, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T029 Run the two new suites (`BB/tests/`). Verify: `node --test BB/tests/outcome-score.test.cjs BB/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0`. Evidence: the command printed `ℹ tests 40`, `ℹ pass 40`, `ℹ fail 0`.
- [x] T030 Rerun the three existing suites (`BB/tests/`). Verify: the T001 results repeat, with the plain-script suite counting its new cases inside `all assertions passed`. Evidence: `behavior-bench-run.test.cjs` → `behavior-bench-run.test.cjs: all assertions passed` (exit 0); `behavior-bench-run-git-timeout.test.cjs` → `ℹ pass 4`, `ℹ fail 0`; `behavior-bench-run-markers.test.cjs` → `ℹ pass 4`, `ℹ fail 0`. The outcome and canary cases sit inside the single plain-script verdict, so no existing assertion was deleted.
- [x] T031 Check the loop fixture as a loop packet (`BB/outcome-fixtures/ofx-loop-001`). Verify: `node SDL/deep-loop/scripts/loop.cjs check --packet BB/outcome-fixtures/ofx-loop-001` exits 0. Evidence: the command printed `{"ok":true,"shape":"graph","cap":2,...}` with `problems` absent and the visible test as the only `protectedFiles` entry (exit 0).
- [x] T032 Run one manual calibration round of the three scenarios on each of the `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` legs with evidence in the executing spec packet (`BB/behavior-bench-run.cjs`). Verify: nine result JSONs, three per leg, each carry an `outcome` section with `status` `graded`, `ungraded` or `void`. Evidence: all nine current cells in `../016-calibration-isolation-rerun/evidence/README.md` section 2 are read from the nine `*.result.json` files under `../016-calibration-isolation-rerun/evidence/` (three per leg, one per scenario), each carrying an `outcome` section with `status` `graded` or `ungraded`: LPO-001 `graded` on all three legs (`baselinePass` 0, `finalPass` 2, `gainFraction` 1); RSO-001 `graded` on all three (`recall` 0.6667, 0.6667 and 1); RVO-001 `graded` on `opencode-go-flash` and `vibe-flash` (3 of 3, `recall` 1, `opencode-go-flash` on a 60-minute budget after a 30-minute attempt hit the hard timeout mid-iteration-2) and `ungraded` / `artifact_missing` on `pi-openscale-flash`, which ended normally after 7 minutes without writing `review/deep-review-findings-registry.json` and is recorded as a real outcome after its one agreed rerun. Every current cell is `isolation.clean: true`, and the fixtures and keys were pristine after each run. Amendment: replaced `on the claude-cli leg` with `on each of the opencode-go-flash, vibe-flash and pi-openscale-flash legs`. Amendment: the nine cells from the 016 round are indexed in `../016-calibration-isolation-rerun/evidence/README.md` section 2.
- [x] T033 Restore the fixtures after the round (`BB/outcome-fixtures/`). Verify: `git status --porcelain BB/outcome-fixtures` prints nothing. Evidence: `git status --porcelain .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures` printed nothing (exit 0) after every suite and the loop check above, so no fixture file is modified or untracked.
- [x] T034 Validate this packet (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures --strict` prints `RESULT: PASSED`. Evidence: the final run printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] Every task is ticked with its command and result except T002, whose expected line numbers predate the build. T004 and T032 were amended from the single `claude-cli` leg to the `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` legs and closed against the evidence indexed in `../016-calibration-isolation-rerun/evidence/README.md` section 2: eight of the nine current cells are `graded`, and `RVO-001` on `pi-openscale-flash` is recorded `ungraded` / `artifact_missing`. Evidence: the task lines in phases 1 to 3 above.
- [x] No `[B]` blocked tasks remaining. Evidence: no task in this packet carries `[B]`.
- [x] Manual verification passed: the calibration round of T032 has nine result files, three per leg, each with an `outcome` section, and every leg has at least one graded cell. Evidence: the nine current cells are indexed in `../016-calibration-isolation-rerun/evidence/README.md` section 2, one row per leg and scenario: eight are `graded` and `RVO-001` on `pi-openscale-flash` is recorded `ungraded` / `artifact_missing`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `decision-record.md`
- **Acceptance**: See `acceptance-criteria.md`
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

A blocked task keeps its `[B]` marker and the command that refused it. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The R9 row resolves: `rg -n '^\| R9 ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints line 118. [EVIDENCE: the command printed `118:| R9 | P1 | A P1 | ...`, the row that names outcome fixtures and held-out keys]
- [x] CHK-002 [P0] The technical approach is decided: `rg -c 'ADR-00[1-6]' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/spec.md` prints 6 or more. [EVIDENCE: the command printed 9]
- [x] CHK-003 [P1] The three runner suites are green before the first edit, as T001 records. [EVIDENCE: T001's three runs repeat green at closeout: `behavior-bench-run.test.cjs` → `all assertions passed`, and the timeout and marker suites each → `ℹ pass 4`, `ℹ fail 0`]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The runner parses: `node --check BB/behavior-bench-run.cjs` exits 0. [EVIDENCE: `node --check .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` exited 0]
- [x] CHK-011 [P0] The scorer parses: `node --check BB/outcome-score.cjs` exits 0. [EVIDENCE: `node --check .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs` exited 0]
- [x] CHK-012 [P1] The scorer uses only built-ins: `rg -n 'require\(' BB/outcome-score.cjs` prints only `node:` modules. [EVIDENCE: the command printed four requires, all `node:` prefixed: `child_process`, `crypto`, `fs`, `path`]
- [x] CHK-013 [P1] No comment carries a task id, finding id or spec path: `rg -n 'T0[0-9][0-9]|REQ-|ADR-|specs/' BB/outcome-score.cjs BB/behavior-bench-run.cjs` prints nothing new. [EVIDENCE: the scan printed nothing for either file (exit 1, no match)]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-001 holds: `node --test BB/tests/outcome-score.test.cjs` prints `ℹ fail 0`. [EVIDENCE: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` printed `ℹ pass 32`, `ℹ fail 0`]
- [x] CHK-021 [P0] AC-002 and AC-007 hold: `node BB/tests/behavior-bench-run.test.cjs` prints `all assertions passed` and the two node:test suites print `ℹ pass 4`. [EVIDENCE: `behavior-bench-run.test.cjs` → `all assertions passed` (exit 0); `behavior-bench-run-git-timeout.test.cjs` and `behavior-bench-run-markers.test.cjs` each printed `ℹ pass 4`, `ℹ fail 0`]
- [x] CHK-022 [P0] AC-003 and AC-005 hold: `node --test BB/tests/outcome-fixtures-selfcheck.test.cjs` prints `ℹ fail 0`. [EVIDENCE: the command printed `ℹ pass 8`, `ℹ fail 0`, including the `drifted fixture fails` case]
- [x] CHK-023 [P1] AC-004 holds: the canary case in `BB/tests/behavior-bench-run.test.cjs` asserts `key_exposure`. [EVIDENCE: `behavior-bench-run.test.cjs:959` asserts `outcome.reason` is `key_exposure` for a canary in stdout and `:1007` for a canary in a copied artifact]
- [x] CHK-024 [P1] A killed or quota-rejected run is never graded: `rg -n 'ungraded' BB/tests/outcome-score.test.cjs` prints the killed and env_error cases. [EVIDENCE: the scan printed `killed run is ungraded` at line 556 and `env_error run is ungraded` at 578, beside the missing-registry, missing-research and missing-artifact cases]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement names R9: `rg -c '\(R9\)' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/spec.md` prints 7. [EVIDENCE: the command printed 7]
- [x] CHK-FIX-002 [P0] The result object has one producer of `outcome`: `rg -n 'outcome' BB/behavior-bench-run.cjs` shows the call site, the result spread, the sample carry and the aggregate only. [EVIDENCE: one producer holds: `scoreOutcome` fills `outcome` at `behavior-bench-run.cjs:1779`, `:1850` spreads it into the result, `:1333` carries it into a sample summary and `:1396` aggregates it. The other hits resolve and validate the key before spawn (`:181-232`), stage the loop fixture (`:243-277`), scan for exposure (`:886`) and redact the transcript (`:1798`); none of them writes the record]
- [x] CHK-FIX-003 [P0] Consumers of the result shape tolerate the extra key: the identity case of T014 passes. [EVIDENCE: `behavior-bench-run.test.cjs:400` asserts a v1 result omits `outcome`, `:448` a v2 contract without the block and `:786` a null block; the suite printed `all assertions passed`]
- [x] CHK-FIX-004 [P0] The exposure scan is tabled for canary in stdout, canary in an artifact, key path in stdout and a clean run: `rg -c 'key_exposure' BB/tests/` prints at least 3. [EVIDENCE: the scan printed 4 in `outcome-score.test.cjs` and 2 in `behavior-bench-run.test.cjs`]
- [x] CHK-FIX-005 [P1] The matrix axes are listed in `plan.md`: `rg -n 'Matrix axes' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/plan.md` prints one line. [EVIDENCE: the command printed one line, `plan.md:88`]
- [x] CHK-FIX-006 [P1] The loop held-out check cannot run at the repo root: `rg -n 'cwd' BB/outcome-score.cjs` shows the fixture copy as the working directory. [EVIDENCE: `outcome-score.cjs:657` runs the held-out check with `cwd: fixtureDir`]
- [x] CHK-FIX-007 [P1] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit the calibration evidence names. [EVIDENCE: `git log -1 --format=%H` printed `338fe6bb9c9839e811d4f51a3e3b8127d9aa0629`, whose short prefix `338fe6bb9c9` is the last harness-fix commit named in `../016-calibration-isolation-rerun/evidence/README.md:162`, and the nine current calibration cells were recorded after it]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No key content sits in a fixture or prompt: `rg -n 'outcome-keys' BB/outcome-fixtures SDL/deep-review/behavior-benchmark SDL/deep-research/behavior-benchmark SDL/deep-loop/behavior-benchmark` prints nothing, and `rg -n "outcome-keys|ofx-" SDL/deep-loop/SKILL.md SDL/deep-loop/README.md` prints nothing, because `/deep:loop` loads `SKILL.md` into the LPO-001 subject. [EVIDENCE: both scans printed nothing (exit 1); the review canary appears in the repository only inside its own `outcome-keys/<key_id>/key.json`]
- [x] CHK-031 [P0] Each canary is absent from its fixture: the self-check test asserts it for every key. [EVIDENCE: `outcome-fixtures-selfcheck.test.cjs:354-355` reads each key's canary and reports a problem when a fixture file contains it; the suite printed `ℹ pass 8`, `ℹ fail 0`]
- [x] CHK-032 [P1] Committed evidence cites the key id and version only: `rg -n 'canary' <executing packet>/evidence` prints nothing. [EVIDENCE: the packet holds no `evidence` tree (only the packet docs and `scratch/.gitkeep`), so no committed evidence carries a canary; the only canary strings in the repository are inside `outcome-keys/*/key.json`]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same scorer functions: `rg -c 'scoreReviewOutcome' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/spec.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/plan.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md` prints a count for each. [EVIDENCE: the command printed 1 for `spec.md`, 1 for `plan.md` and 2 for `tasks.md`]
- [x] CHK-041 [P1] The framework states the spend cap and owner: `rg -n 'three cells|system-deep-loop maintainers' BB/framework.md` prints two lines. [EVIDENCE: the scan printed `framework.md:470` for three cells and `:478` for the maintainers]
- [x] CHK-042 [P2] The deep-loop package index links the framework: `rg -n 'framework.md' SDL/deep-loop/behavior-benchmark/behavior-benchmark.md` prints one line. [EVIDENCE: the scan printed one line, `behavior-benchmark.md:22`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Run output stays out of git: `git status --porcelain BB/outcome-fixtures` prints nothing after the restore. [EVIDENCE: the command printed nothing (exit 0)]
- [x] CHK-051 [P1] Live evidence lives in the executing spec packet and never in the skill tree: `ls BB` lists no `evidence` folder. [EVIDENCE: `ls` lists the runner, the scorer, the comparison tool, the framework, the two fixture trees, the README and `tests`; no `evidence` folder]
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
