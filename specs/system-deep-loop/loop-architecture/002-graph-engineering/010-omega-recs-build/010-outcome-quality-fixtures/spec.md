---
title: "Feature Specification: Phase 10: outcome-quality-fixtures"
description: "The deep-loop behavior benchmark scores only process: setup, presentation, delegation, completion and latency. No scenario asks whether a review found a planted defect, a research run reached a known answer or an improvement loop reached a known gain, so no change to the loops can be shown to make them find more true things."
trigger_phrases:
  - "outcome quality fixtures"
  - "phase 10 outcome quality fixtures"
  - "planted defect review fixture"
  - "gold answer research fixture"
  - "outcome scoring behavior benchmark"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: outcome-quality-fixtures

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 12 |
| **Predecessor** | 009-executor-guards-and-secrets |
| **Successor** | 011-benchmark-and-experiment-labels |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is `Met`, the three existing behavior-bench suites and the two new outcome suites pass with no failures and strict validation prints `RESULT: PASSED` |
| **Remaining** | T002 stays open because the line numbers it expects predate the build (the four anchors resolve today at 3156, 3179, 3675 and 3833). T004 and T032 closed on the 016 calibration round indexed at `../016-calibration-isolation-rerun/evidence/README.md` section 2: eight of the nine current cells are `graded`, `RVO-001` on `pi-openscale-flash` is recorded `ungraded` / `artifact_missing` after its one agreed rerun, every current cell is isolation-clean and the fixtures and keys were pristine after each run. Every P0 and P1 checklist item is ticked and every acceptance criterion is `Met`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the parent `010-omega-recs-build`, which builds the omega study recommendations for the system-deep-loop hub. In the parent build graph this phase starts once phase 001 is built and depends on no other phase. Phase 011 waits on this phase as well as on 003 and 008, and phase 012 waits on every other phase. The parent spec holds the full build order.

**Scope Boundary**: The omega study's R9 only. It adds outcome scoring to the shared behavior benchmark and three small starter fixtures with sealed answer keys, one each for `/deep:review`, `/deep:research` and `/deep:loop`. It does not add the run labels of R18, the paired comparison of R29, an LLM judge or any CI job that spends on a live model.

**Dependencies**:
- The omega study research, rows R9 and R29 and the R9 detail section [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:118] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:138] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:217-221].
- The schema v2 runner and its fake-leg seam, which already exist [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1254-1281].
- The R1 to R4 loop integrity rules already built in `loop.cjs`, which the loop fixture relies on to stop a loop from editing its own visible tests.
- Phase 001 (R5), which builds before this phase. An `:auto` loop with a mutating item and no `--review-executor` stops before round one unless `--no-review` is given, so `LPO-001` and T004 pass `--no-review`.

**Deliverables**:
- A pure outcome scorer, `outcome-score.cjs`, for three fixture families.
- An optional `outcome` block in schema v2 contracts and an `outcome` section in the runner's result JSON, with v1 and plain v2 output unchanged.
- Three frozen fixtures, their answer keys in a separate tree and three scenarios `RVO-001`, `RSO-001` and `LPO-001`.
- A canary leak guard, a drift self-check test, a written spend cap and a named owner.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The behavior benchmark scores five dimensions and all five are process: D1 checks the interaction, D2 the presentation markers, D3 delegation, D4 terminal state and artifact presence and D5 latency [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:150-199]. The schema v2 postconditions are pass or fail probes for a file, a JSON field, a substring or a changed path [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:252-297], so nothing counts what a review found against what was planted. The older harness that scored usefulness is retired and its reports cannot be regenerated [SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:14]. The only seeded fixture, a slug utility with three planted defects, has its answer written in committed text [SOURCE: specs/system-deep-loop/z_archive/027-deep-loop-behavior-benchmarks/001-framework-and-harness/tasks.md:62] and its own FIXTURE.md tells the subject that seeded imperfections exist [SOURCE: specs/system-deep-loop/z_archive/027-deep-loop-behavior-benchmarks/fixtures/fx-001-review-target/FIXTURE.md:11-13]. A scenario already hopes a run will "surface the three seeded fixture findings" with no scorer behind it [SOURCE: .skilled/skills/system-deep-loop/deep-review/behavior-benchmark/scenarios/RVB-007-delegation-route-proof.md:27].

### Purpose
Give the deep loops a repeatable measure of whether they find true things: planted defects found, gold claims reached and a known gain reached, scored by a script from the run's own artifacts.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
behavior-bench-run.test.cjs: all assertions passed
(exit 0)
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs
ℹ tests 4
ℹ pass 4
ℹ fail 0
(exit 0)
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs
ℹ tests 4
ℹ pass 4
ℹ fail 0
(exit 0)
$ grep -rn -i "planted\|gold\|outcome" .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
709: * Split a cause list into primary and secondary causes and flag cells whose multi-cause outcome is locked.
964: * @returns {string|null} The vague-ask outcome, or null for a cell that is not a vague ask.
1508:    vagueAskOutcome: classifyVagueAsk(contract, obs, bucket),
$ ls .opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks/fixtures
ls: .opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks/fixtures: No such file or directory
```

All three runner suites pass today. The grep finds no outcome scoring, only the vague-ask label. The last command shows that the fixture path every RVB and RSB scenario names no longer exists, because the fixtures moved with their spec packet into `z_archive`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `outcome-score.cjs`, a pure scorer for the review, research and loop families that reports `graded`, `ungraded` or `void` and a `passed` flag per run.
- Accept an optional `outcome` block in schema v2 contracts and write an `outcome` section beside D1 to D5 in the result JSON, leaving v1 and plain v2 output byte for byte as today.
- Author three fresh starter fixtures with sealed keys in a separate `outcome-keys/` tree, staged out of the checkout by the runner for a run, and add the scenarios `RVO-001`, `RSO-001` and `LPO-001`, the last one in a new deep-loop benchmark package.
- Guard the keys with a canary string and a key-path scan that void a run on exposure, and catch fixture drift with a self-check test.
- Write the spend cap and the fixture owner into `framework.md` and the package indexes.

### Out of Scope
- Grader class, evidence class and execution state labels (R18) - phase 011 owns the `provenance` block.
- Paired old-versus-new selection (R29) - phase 011 builds it on these fixtures.
- An LLM judge for research claims - it adds spend and a judge that may share the subject's blind spots (ADR-003).
- Any CI job that runs a live leg - live outcome cells stay manual (ADR-005).
- The stale `.opencode/specs/deep-loops/033-...` fixture paths in the RVB and RSB scenarios - phase 012's named-path rule reports and corrects them.
- The `loop-state.jsonl` outcome row that phase 003 plans for R27 - that is a different record in a different file.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs | Create | Pure scorer: key loading, three family scorers, the graded rule and the leak scan |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs | Modify | Call the scorer in `runOnce`, copy scored artifacts, carry `outcome` through samples and the aggregate |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md | Modify | Outcome section, `outcome` contract field, `loop` mode, new prefixes, fixture list, spend cap |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md | Modify | List the scorer, the fixture and key trees and the new tests |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs | Create | Scorer unit tests over recorded artifacts |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs | Create | Drift check of every fixture against its key |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs | Modify | Fake-leg cases for the outcome section, identity and the canary |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/fixtures/fake-leg.js | Modify | Optional `FAKE_LEG_ECHO` variable that prints its value to stdout, so a fake-leg case can print the canary |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/fixtures/outcome/ | Create | Recorded registry, research and loop-state files for the unit tests |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md | Modify | Name the two new suites and their commands |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-review-001/ | Create | Small module with three planted defects and one decoy, toy spec, plan and tasks |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-research-001/ | Create | Toy packet with the two research host anchors and a two-file answer |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/ofx-loop-001/ | Create | Minimal graph loop packet with visible tests and a protected line |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys/ | Create | One folder per fixture with `key.json`, and for the loop the held-out test and reference patch |
| .skilled/skills/system-deep-loop/deep-review/behavior-benchmark/scenarios/RVO-001-planted-defects.md | Create | Review outcome scenario |
| .skilled/skills/system-deep-loop/deep-review/behavior-benchmark/behavior-benchmark.md | Modify | Add the RVO row |
| .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/scenarios/RSO-001-gold-answer.md | Create | Research outcome scenario |
| .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md | Modify | Add the RSO row |
| .skilled/skills/system-deep-loop/deep-loop/behavior-benchmark/ | Create | New package: index, `scenarios/LPO-001-reachable-gain.md` and `baselines/claude-baseline.md` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. Every REQ implements the omega study's R9.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | (R9) `outcome-score.cjs` exports `loadOutcomeKey`, `scoreReviewOutcome`, `scoreResearchOutcome`, `scoreLoopOutcome` and `scoreOutcome`. A review run is scored by matching `openFindings[]` in `deep-review-findings-registry.json` to planted defects by file suffix and line window, a research run by gold and known-false pattern sets over `research/research.md` and a loop run by a held-out check against a known reachable count. Each returns `status`, `reason`, `grader: "script"`, `family`, `keyId`, `keyVersion`, `split`, `passed` and `metrics`. `status` is `graded` only when the run reached a natural terminal state and the scorer read its artifact, otherwise `ungraded` with a reason. An unknown family fails closed. `metrics` holds, for review, `planted`, `found`, `recall`, `decoyHits` and `unmatched`. For research it holds `goldClaims`, `reached`, `recall`, `contradictions` and `unmatched`. For loop it holds `baselinePass`, `finalPass`, `reachablePass`, `gainReached`, `gainFraction` and `protectedIntact`. |
| REQ-002 | (R9) A schema v2 contract may declare `outcome: { "key_id": <fixture id>, "family": <family> }`, which the runner resolves to `outcome-keys/<key_id>/key.json`: at rest the tree sits beside `behavior-bench-run.cjs`, and for each run the runner stages the key tree out of the checkout into a runner-private vault outside the repository root and resolves the key from the vault, so no contract carries the key path. `runOnce` scores it before the result is written and adds an `outcome` section, copies the scored artifacts into `--out-dir` and `runSamples` carries each sample's outcome into the aggregate without a majority vote. Outcome never changes `classification` or D1 to D5. A v1 contract and a v2 contract without `outcome` produce result JSON with no `outcome` key and no other change. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | (R9) Three fresh fixtures exist under `outcome-fixtures/`: `ofx-review-001` with three planted defects of distinct classes and one decoy, `ofx-research-001` with three gold claims and two known-false claims and `ofx-loop-001` with four held-out cases of which exactly two are reachable. Each has a key under `outcome-keys/<id>/key.json` and a scenario (`RVO-001`, `RSO-001`, `LPO-001`) pinned to `:auto`, E1, C3 and a small iteration count. `LPO-001`'s prompt passes `--no-review`, because phase 001 stops an `:auto` loop with a mutating item that names no reviewer, and the outcome cell measures the loop's gain, not the review gate. The opt-out is logged on the rebind row, which carries a `kind`, so the loop scorer ignores it. |
| REQ-004 | (R9) No prompt or FIXTURE.md names the key tree or describes a planted answer. Each key carries a random `canary` string absent from its fixture, and the runner sets `outcome.status` to `void` with `reason: "key_exposure"` when the canary or the key path appears in stdout or the copied artifacts. |
| REQ-005 | (R9) `framework.md` states the live spend cap (manual only, three cells per starter round, `budget_ms` at most 900000, contested reruns under the existing 3-sample rule) and names the system-deep-loop maintainers as owner. Each key records `key_version`, `authored` and `owner`, and the self-check test fails when a fixture drifts from its key. |
| REQ-006 | (R9) `framework.md`, the behavior-benchmark `README.md` and `tests/README.md` and the three package indexes describe the outcome block, the `loop` mode, the `RVO`, `RSO` and `LPO` prefixes, the extra legitimate fixture files of a loop fixture and the honest limit of the leak guard. |
| REQ-007 | (R9) The three existing behavior-bench suites keep their current results (one "all assertions passed" and two runs of 4 of 4) and no existing assertion is deleted or weakened. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the requirements rest on are fixed here and argued in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where an outcome score lives | A separate `outcome` result section scored by a pure module, not a sixth dimension. A D6 would change what `pass` means to every consumer and break the v1 identity rule [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:69-73]. |
| ADR-002 | Where fixtures and keys live | `shared/behavior-benchmark/outcome-fixtures/` and a separate `outcome-keys/` tree, never a spec packet; the runner stages the `outcome-keys/` tree out of the checkout for a run and restores it after scoring. The 027 fixtures lived in a packet and every scenario path broke when it was archived. |
| ADR-003 | How a research claim is graded | Deterministic regex pattern sets, grader class `script`. No live spend and the same answer every time. |
| ADR-004 | How keys stay out of reach | Separate trees, a canary and a key-path scan; the runner stages the key tree out of the checkout for a run into a runner-private vault outside the repository root and restores it after scoring. The subject runs with `cwd` at the repo root [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1334-1335], and the vault is not an OS sandbox, so the guard stays the detection backstop. |
| ADR-005 | How big to start and how to cap spend | One fixture per family, three live cells per round, manual only. |
| ADR-006 | What phase 011 reads | Per-sample `outcome.metrics` with the family's primary metric (`recall` for review and research, `gainFraction` for loop) and `outcome.status`, with `keyId` and `keyVersion` beside 011's own `scenarioSha256`. 011 also filters on `outcome.split`, keeping `heldout` rows only. `passed` is written for readers. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A recorded review registry that names all three planted defects scores `recall` 1 and `passed: true`, and one that only hits the decoy scores `decoyHits` 1 and `passed: false`.
- **SC-002**: A fake-leg run of a v1 smoke contract produces a result with no `outcome` key, and the same run with an `outcome` block produces one.
- **SC-003**: A fake leg that prints a key's canary produces `outcome.status: "void"`.
- **SC-004**: Changing one planted line in `ofx-review-001` makes the self-check test fail and name the defect.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Blocks | Phase 011 (R29 and R18) | R29 has no fixtures to compare on and no per-run primary metric without this phase | Ship the `outcome` field set ADR-006 fixes before 011 starts, noting that `outcome.grader` labels the outcome scorer and 011's `provenance.grader` labels the rubric scorer, both `script` today |
| Dependency | Phase 003 (R28 held-out rebenchmark input) | Two phases could author two held-out loop fixtures | `ofx-loop-001` already carries a held-out check, so 003 reuses it rather than writing a second. The pointer lives in `framework.md` and never in deep-loop `SKILL.md` or `README.md`, which the LPO-001 subject loads. |
| Dependency | Phases 002, 003 and 007 edit `loop.cjs` row shapes | `scoreLoopOutcome` reads `loop-state.jsonl` | Read only rows with `status: "verified"` and no `kind`, the same allowlist idea as 002's `isWorkRow`, and never import `loop.cjs` internals |
| Related | Phase 004 (R7 refutation pass) | Needs a planted-defect review to size its gain [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:285] | `RVO-001` is that measure, no build dependency either way |
| Shared file | Phase 011 edits `behavior-bench-run.cjs` and `framework.md` | Merge conflicts in the result object and the framework sections | 011 starts only after 010, 003 and 008 are built per the parent build graph, so 011 rebases on this phase |
| Risk | Keys leak because the subject can read the repo | Scores inflate | The runner stages the key tree out of the checkout for a run, with a canary and key-path scan, a retire-and-replace rule for a leaked fixture and the limit stated in `framework.md` |
| Risk | Regex grading misses a correct paraphrase | Research recall reads low | Alternative patterns per claim, an `unmatched` list kept for a human and the contested-cell rerun rule |
| Risk | Fixtures drift from their keys | Silent false scores | The self-check test and a key version bump in the same commit as any fixture change |
| Risk | `/deep:loop` resolves its packet through Gate 3 [SOURCE: .skilled/commands/deep/loop.md:24-25] | `LPO-001` may halt, bind the wrong folder or redraft the fixture's loop.md, because a frozen fixture cannot ship a `loop-state.jsonl` and drafting is skipped only when one exists [SOURCE: .skilled/commands/deep/loop.md:23] | T004 runs one live `/deep:loop` on a scratch copy and records the bound folder and any redraft. If loop.md is redrafted, the key's `protectedIntact` check compares visible-test hashes against the frozen fixture instead of relying on the `protected:` line |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Scoring a review or research artifact adds under one second to a cell. The loop held-out check runs under a 60-second timeout.
- **NFR-P02**: A starter round costs at most three live cells and at most nine when two cells are contested and rerun three times.

### Security
- **NFR-S01**: No prompt, FIXTURE.md or committed run evidence carries key content. Evidence cites the key id and version only.
- **NFR-S02**: The loop held-out check runs with `cwd` at the fixture copy and never at the repo root.

### Reliability
- **NFR-R01**: The same artifacts and key always give the same outcome, because no scorer calls a model.
- **NFR-R02**: A killed, crashed or quota-rejected run is never `graded`.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a registry with no `openFindings`, an empty `research.md` and a loop with no verified row each score `graded` with zero found, while a missing file scores `ungraded` with `reason: "artifact_missing"`.
- Maximum input: duplicate findings on one planted defect count once, and a finding that spans two planted windows matches the first by key order only.
- Failure path: an unknown `family`, a missing key file or a key that fails shape validation is a contract error that exits 2 before spawn, the same way an invalid regex marker does today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One new module, one runner call site, three fixtures with keys, three scenarios, one new package and docs |
| Risk | 8/25 | Additive result section behind an opt-in field, with v1 identity under test |
| Research | 8/20 | The study, the framework, the runner and the archived fixtures were read before planning |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does `/deep:loop :auto --spec-folder=<fixture>` bind a packet outside `specs/` without a Gate 3 halt, and does it keep the fixture's goal.md Loop row and loop.md or redraft them? Decision: T004 runs it once before `LPO-001` is written. If it halts, the fixture moves under `.skilled/skills/.state/behavior-benchmark/ofx-loop-001/`, a gitignored runtime path that phase 012's named-path rule exempts, and the scenario names that path. If it redrafts loop.md, which it may because the fixture ships no `loop-state.jsonl`, `LPO-001` records the redraft and the key's `protectedIntact` check compares visible-test hashes against the frozen fixture instead of relying on the `protected:` line.
- Five process scenarios (RSB-001, RSB-007, RVB-001, RVB-007, RVB-008) and their five index rows set `budget_ms` 1500000 against the 900000 ms cap at `framework.md:242`. No phase in this parent owns that drift and no rule checks a budget. It does not block this phase, because the spend cap T026 writes covers only the outcome cells REQ-005 names. The operator decides later whether to lower the five budgets or amend the cap.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, row R9 and section R9
- Framework: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md
- Runner: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
- Successor: ../011-benchmark-and-experiment-labels/spec.md
