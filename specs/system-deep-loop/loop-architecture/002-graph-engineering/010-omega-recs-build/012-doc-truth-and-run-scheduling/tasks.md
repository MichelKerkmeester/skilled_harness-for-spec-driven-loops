---
title: "Tasks: Phase 12: doc-truth-and-run-scheduling"
description: "Ordered tasks for six work packages: the drift check's wiring, verified-by, include and claims rules, the run index and the scheduled-run recipe. Every task names its file, its REQ and a command whose output proves it."
trigger_phrases:
  - "doc truth and run scheduling tasks"
  - "drift check rules tasks"
  - "run index tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: doc-truth-and-run-scheduling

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

Three shell variables shorten the commands below. `DL` is `.skilled/skills/system-deep-loop`. `DRIFT` is `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`. `RT` is `npm --prefix .skilled/skills/system-deep-loop/runtime test --`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Reproduce the drift baseline (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `DRIFT --facts` prints `"errors": []` and exits 0, and `DRIFT` exits 1 with one `report index mismatch` error.
- [ ] T002 Capture the runtime suite and runner suite baselines (`scratch/runtime-suite-baseline.txt`). Verify: the file holds the pass and fail counts of `npm --prefix .skilled/skills/system-deep-loop/runtime test` and the `ℹ tests` and `ℹ fail` lines of `node --test DL/deep-loop/scripts/tests/`.
- [ ] T003 Confirm the cited lines still hold (`DL/runtime/scripts`). Verify: `rg -n 'function runFacts|function parseArgs' DL/runtime/scripts/check-documentation-drift.cjs` prints each function once, and `rg -n 'function writeOrchestrationSummary' DL/runtime/scripts/fanout-pool.cjs` prints the function once. Record the lines found, since 004 edits the checker and 008 edits fanout-pool.cjs before this phase.
- [ ] T004 Time the facts run before the first edit (`scratch/runtime-suite-baseline.txt`). Verify: `time DRIFT --facts` real time is written to the file.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Shared marker scan and library wiring (REQ-001)

- [ ] T005 Add `scanMarkers(lines)`, returning each `<!-- kind: ... -->` marker with its line and the fence that follows it, or none (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `RT tests/unit/check-documentation-drift.vitest.ts` exits 0 with the new `scanMarkers` fixture case passing.
- [ ] T006 Add `libraryWiring(root)`: walk the entry folders and the `runtime/lib` paths named in `.skilled/commands/deep/assets/*.yaml`, drop type-only imports, resolve `.js` specifiers to `.ts` and tag each reached domain with its first non-lib caller (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: the fixture case with `lib/a`, `lib/b`, `lib/c` and `lib/d` reports a and b wired and c and d not wired.
- [ ] T007 Add `--wiring` to `parseArgs` and print the inventory (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `DRIFT --wiring` prints 40 entries and exits 0.
- [ ] T008 Add `factsWiringErrors` that compares the `Wired` column with the trace and fails a missing row (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: the fixture case with a flipped cell exits 1 and names the README line.
- [ ] T009 Add the `Wired` column to the domain table with the values `DRIFT --wiring` prints (`DL/runtime/lib/README.md`). Verify: `DRIFT --facts` prints `"errors": []`.

### WP2: verified-by markers and named paths (REQ-002)

- [ ] T010 Add `factsVerifiedByErrors` for malformed, dangling, missing and unrelated markers (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `RT tests/unit/check-documentation-drift.vitest.ts` exits 0 with one passing case per failure kind and one passing marker.
- [ ] T011 Add `factsNamedPathErrors` over the facts docs plus `benchmark/README.md` and every `DL/*/behavior-benchmark/scenarios/*.md` file (a glob, so the deep-loop package phase 010 adds is covered), as REQ-002 defines it: backticked tokens, JSON `fixture` values and the words of JSON `prompt` values split on whitespace and on `=`, checked when they start with `.skilled/`, `.opencode/`, `.github/` or `specs/`, cut at the first placeholder and resolved from the repository root, plus `benchmark/` tokens in `benchmark/README.md` resolved from the hub root, with `.skilled/skills/.state/`, `runtime/database/` and the bare `.opencode/specs/` root exempt (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: before the doc fixes, `DRIFT --facts` reports the `benchmark/compiled-routing/` line of `benchmark/README.md` (record the line found, since phase 011 edits that README before this phase), the `.opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks` paths and every other named-path entry under Known drift in `spec.md`, and nothing else.
- [ ] T012 Add the known drift shapes as fixture cases (`DL/runtime/tests/unit/check-documentation-drift.vitest.ts`): a missing backticked path, a missing path in a JSON `fixture` value, a missing `--spec-folder=<path>` inside a JSON `prompt` value, an exempt `runtime/database/` path and a bare `.opencode/specs/` root. Verify: the three missing-path cases exit 1 and name file and line, and the two exempt cases report nothing.
- [ ] T013 Correct every path the rule reports (`DL/benchmark/README.md`, `DL/deep-research/behavior-benchmark/scenarios/*.md`, `DL/deep-review/behavior-benchmark/scenarios/*.md`, `DL/runtime/manual-testing-playbook/manual-testing-playbook.md` and the 23 scenario files Known drift lists, `DL/deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md`, `.skilled/commands/deep/assets/deep-research-presentation.txt`, `.skilled/commands/deep/assets/deep-review-presentation.txt`, `DL/runtime/references/integration-points.md`). Replace `.opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks/fixtures/` with `specs/system-deep-loop/z_archive/027-deep-loop-behavior-benchmarks/fixtures/`, `.opencode/specs/system-deep-loop/030-deep-loop-improved/002-runtime/` with `specs/system-deep-loop/z_archive/024-deep-loop-improved/002-deep-loop-runtime/` and the other `.opencode/specs/system-deep-loop/030-deep-loop-improved/` children with the same child under `specs/system-deep-loop/z_archive/024-deep-loop-improved/`. Drop the `.opencode/` prefix where the path exists under `specs/`, and rewrite the missing fixture and legacy stub paths to name what exists. The command mirrors are symlinks, so check them with `sync-runtime-mirrors.cjs --check` after the presentation edits. Verify: `rg -c '\.opencode/specs/deep-loops/033' DL/deep-research/behavior-benchmark DL/deep-review/behavior-benchmark` prints no count above 0, `rg -l '\.opencode/specs/system-deep-loop/' DL/runtime/manual-testing-playbook .skilled/commands/deep/assets` prints nothing and `DRIFT --facts` prints `"errors": []`.
- [ ] T014 Add verified-by markers on fences whose commands a test already runs (`DL/README.md`, `DL/deep-research/README.md`, `DL/deep-review/README.md`). Change README.md:158 to state that the full run currently also reports the known report index mismatch and exits 1, and that `--facts` is the gated check that exits 0. Verify: `rg -c 'verified-by:' DL/README.md` prints 3 or more, `rg -n 'report index mismatch' DL/README.md` prints a line and `DRIFT --facts` prints `"errors": []`.

### WP3: include markers and the fixer (REQ-003)

- [ ] T015 Add `factsIncludeErrors` with symbol and line-span anchors and refuse a source path outside the repository root (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `RT tests/unit/check-documentation-drift.vitest.ts` exits 0 with cases for a match, a differing body, an unknown symbol, an out-of-range span, a malformed marker and an escaping path.
- [ ] T016 Add `--fix` through `applyIncludeFixes`, writing only marked fences (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: the fixture case runs `--fix`, then a second `--facts` run exits 0, and an unmarked fence in the same file is byte-identical.
- [ ] T017 Mark the three type excerpts and run `--fix` (`DL/runtime/references/state-format.md`). Verify: `rg -c 'include:' DL/runtime/references/state-format.md` prints 3 and `DRIFT --facts` prints `"errors": []`.

### WP4: countable-facts registry (REQ-004)

- [ ] T018 Add `FACT_CLAIMS` with `executor-kinds`, `mode-packets` and `lib-domains`, a number-word parser from zero to ninety-nine and `factsClaimErrors` (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `RT tests/unit/check-documentation-drift.vitest.ts` exits 0 with cases for a match, a mismatch, `thirty-seven`, an unknown key and an unclosed span.
- [ ] T019 Add `--claims` (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `DRIFT --claims` prints `executor-kinds` 9, `mode-packets` 3 and `lib-domains` 40.
- [ ] T020 Mark the count sentences: a `mode-packets` span on "The three mode packets" at `DL/README.md:55`, and one new section 3 body sentence in `DL/runtime/lib/README.md`, `The library holds <!-- n: lib-domains -->40<!-- /n --> domains.` The frontmatter `thirty-seven` spine count stays unmarked. Verify: `rg -c '<!-- n:' DL/README.md DL/runtime/lib/README.md` prints a non-zero count for both, `DRIFT --facts` prints `"errors": []` and `python3 .skilled/skills/sk-doc/scripts/validate_document.py DL/runtime/lib/README.md --type readme` still passes with the span in place.
- [ ] T021 Accept `--wiring`, `--claims` and `--fix` and keep a typo at exit 2 (`DL/runtime/tests/unit/typo-flags.vitest.ts`). Verify: `RT tests/unit/typo-flags.vitest.ts` exits 0.

### WP5: run index (REQ-005)

- [ ] T022 [P] Create `run-index.cjs` with `resolveRunIndexPath`, `appendRunIndexRow`, `readRunIndex`, `foldRuns`, a `loopRunId(packetDir)` helper that returns `<packet basename>-<ts of the first row in loop-state.jsonl, of any kind>` and the `list` and `append` commands (`DL/runtime/scripts/run-index.cjs`). `append --status started` writes nothing when the index already holds a started row for that run id. Verify: `RT tests/unit/run-index.vitest.ts` exits 0 with cases for a round trip, a started plus finished fold, a fan-out run with a dead pid as `interrupted`, a single-executor run with a null pid that reads `interrupted` only when its lock file is gone or stale (`isStaleLoopLock` on `lastHeartbeatIso`) and no finished row exists, a loop run that never reads `interrupted`, a `loopRunId` case whose first row is a `verify_review` row, a fold where two finished rows share a run id and the latest wins, a repeated started row written once, `--since`, `--spec-folder`, `--status`, `--limit`, a null cost, the bot trigger, a torn last line and an unknown flag at exit 2.
- [ ] T023 After 008 and 009 have landed on `fanout-run.cjs`, write the fan-out run's started row after the `--preview` return and after the aggregate-budget refusal, and before the "no CLI lineages to spawn" early return, so every summary write has a started row before it. Never write it on `--preview`. Write the finished row at the three summary writes, with `cost_usd` from `provider_cost_usd.total` (null when absent) and the stop reason the summary carries. This runner is the only writer for a fan-out run (`DL/runtime/scripts/fanout-run.cjs`). Add the cases below to `DL/runtime/tests/unit/fanout-run.vitest.ts` with `DEEP_LOOP_RUN_INDEX` on a temp file. Verify: `RT tests/unit/fanout-run.vitest.ts` exits 0 and its new cases find exactly one started and one finished row per run, show that a fan-out run with two lineages yields exactly one run in `run-index.cjs list`, and show that a `--preview` run and a refused aggregate-budget run write no run index row, and a run refused by `--sandbox-widening refuse` writes no run index row.
- [ ] T024 [B] Write a finished row under `loopRunId(packetDir)` with a null pid when a `record` or the final-verify run in `next` appends a row that moves the status into `done`, `capped` or `no_progress` (`DL/deep-loop/scripts/loop.cjs`), and add a `node:test` case with `DEEP_LOOP_RUN_INDEX` on a temp file to `DL/deep-loop/scripts/tests/loop.test.cjs`. This phase builds after every other phase, so 007 is already built. The task stays blocked until `git log` on `loop.cjs` shows 007's commit. Verify: `node --test DL/deep-loop/scripts/tests/` prints `ℹ fail 0` and a count at or above the T002 baseline, and a new test shows that a passing final verify appended by `next` writes the finished row.
- [ ] T024a Add a started-row step to `.skilled/commands/deep/assets/deep-loop.yaml` after `step_pin_contract` exits 0, running `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs append --status started --loop-type loop --runner loop --spec-folder {spec_folder}`, which takes its run id from `loopRunId` and its pid as null. A resumed run writes no second started row, because `append` skips a run id that already has one. The mirrors are symlinks, so only check them. Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS` and the `run-index.vitest.ts` loop case shows one started and one finished row under the same run id.
- [ ] T025 Write a finished row after each of the four `stage` calls in `closeOut`, status `finished` after `synthesis_complete` and `incomplete` after `synthesis_incomplete`, keyed on `config.lineage.sessionId` with the stop reason. Skip the row when the state log sits under a `lineages/` folder, `config.fanout_lineage_artifact_dir` is bound or `config.fanout` is present (`DL/runtime/scripts/synthesis-closeout.cjs`), with the new cases in `DL/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts`. Verify: `RT tests/unit/synthesis-closeout-run-identity.vitest.ts` exits 0 with the new finished-row case and a lineage skip case passing. The finished case writes a research.md holding ## Supported Claims and ## Non-Claims, and the incomplete case drops ## Non-Claims so phase 006's invariant stages synthesis_incomplete.
- [ ] T026 Add a started-row step after `step_create_config` and after phase 007's `maxCostUsd` init refusal step, so a refused run writes no started row, `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs append --status started --run-id {session_id_init} --loop-type research --runner single --spec-folder {spec_folder} --lock-path {state_paths.lock_file}`, and the same in `deep-review.yaml` with `--loop-type review`. The step skips when `config.fanout_lineage_artifact_dir` is bound. A fan-out root never reaches `phase_init`, so it never runs there (`.skilled/commands/deep/assets/deep-research.yaml`, `.skilled/commands/deep/assets/deep-review.yaml`). The mirrors are symlinks, so only check them. Verify: `node DL/runtime/scripts/check-contract-drift.cjs` passes and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
- [ ] T027 Document the script, its flags and exit codes and the operator view (`DL/runtime/scripts/README.md`, `DL/runtime/references/script-interface-contract.md`, `DL/README.md`), and add one line beside the drift check that names the wiring and claims rules (`DL/ARCHITECTURE.md`). Verify: `rg -n 'run-index.cjs' DL/runtime/scripts/README.md DL/runtime/references/script-interface-contract.md DL/README.md` prints one line or more per file and `rg -n -i 'wiring' DL/ARCHITECTURE.md` prints one line or more.

### WP6: scheduled runs through the bots hub (REQ-006)

- [ ] T028 Create the recipe with a cron start, `cli-codex`, `isolation: shared`, `spec_folder` and a body that runs `/deep:<mode>:auto {{topic_or_target}} --spec-folder={{spec_folder}} --restart --max-iterations={{max_iterations}}`, with `topic_or_target` a required parameter in `recipe.json` with a sample (`.skilled/skills/system-skilled-bots/assets/recipes/deep-loop-sweep/bot.txt`, `recipe.json`). Verify: `rg -c '\{\{' .skilled/skills/system-skilled-bots/assets/recipes/deep-loop-sweep/bot.txt` prints a count, every token names a parameter in `recipe.json` and the bot.txt the T029 gate fills carries a non-empty topic or target after `/deep:<mode>:auto`.
- [ ] T029 Add the recipe to `SHIPPED` and the count, and rename the test title at :44 to "ships the seven recipes" (`.skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts`). Add it to the gallery table and count (`.skilled/skills/system-skilled-bots/assets/recipes/README.md`). Change the six-recipe count to seven in `.skilled/skills/system-skilled-bots/USER-GUIDE.md` at :574 and :2860, `feature-catalog/feature-catalog.md:136` (and name the new recipe in its list), `skilled-bot-creation/references/bot-definition.md:95` and `runtime/tests/README.md:136`. Verify: `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` exits 0 and `rg -n -i 'six (shipped )?recipes' .skilled/skills/system-skilled-bots -g '!**/changelog/**'` prints nothing.
- [ ] T030 Copy `SKILLED_BOT_RUN_ID` into the `trigger` field when it is set (`DL/runtime/scripts/run-index.cjs`). Verify: the `run-index.vitest.ts` trigger case passes with and without the variable.
- [ ] T031 Add a "Run on a schedule" section naming the recipe, `/bots:schedule`, the held-disabled first install and the archive growth from `--restart` (`DL/README.md`). Verify: `rg -n 'deep-loop-sweep' DL/README.md` prints one line or more and `DRIFT --facts` prints `"errors": []`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T031a Regenerate both compiled contracts, because both workflow YAMLs and both presentation files are contract sources (.skilled/commands/deep/assets/compiled/). Verify: node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/research --write and --command deep/review --write each print a path, and node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs prints OK.
- [ ] T032 Run the whole runtime suite (`DL/runtime`). Verify: `npm --prefix .skilled/skills/system-deep-loop/runtime test` shows no failure absent from `scratch/runtime-suite-baseline.txt`.
- [ ] T033 Rerun the live-tree checks (`DL/runtime/scripts/check-documentation-drift.cjs`). Verify: `DRIFT --facts` prints `"errors": []` and `DRIFT` reports only the baseline report index mismatch.
- [ ] T034 Compare facts run time with T004 (`scratch/runtime-suite-baseline.txt`). Verify: `time DRIFT --facts` is under twice the T004 value.
- [ ] T035 Close the packet with strict validation (`012-doc-truth-and-run-scheduling`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: one `bots run` of the recipe finishes and `run-index.cjs list --limit 1` shows it with a bot trigger
- [ ] `DRIFT --facts` prints `"errors": []` with all four new rules on
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` section 11 rows R21 and R52 to R56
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

A blocked task keeps its `[B]` marker and the reason it waits. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] One REQ per recommendation: `rg -n '^\| REQ-00[1-6] \| R(21|5[2-6])\.' spec.md` prints six REQ rows.
- [ ] CHK-002 [P0] The baseline is recorded: `rg -n 'report index mismatch' plan.md` prints the baseline block.
- [ ] CHK-003 [P1] Every other phase is built before this phase starts, so sibling 007 is merged before T024: `git log --oneline -- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` shows its commit.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The checker parses: `node --check .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0.
- [ ] CHK-011 [P0] The run index parses: `node --check .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs` exits 0.
- [ ] CHK-012 [P1] The checker keeps to built-ins: `rg -n 'require\(' .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` prints only `node:` modules.
- [ ] CHK-013 [P1] No added code comment carries a task id, R id or spec path: `git diff -U0 main -- '*.cjs' '*.ts' | rg '^\+.*(//|/\*|\*).*(T0[0-9]{2}|\bR[0-9]{2}\b|REQ-|ADR-|specs/)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-001 to AC-004 hold: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts` exits 0.
- [ ] CHK-021 [P0] AC-005 holds: `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts tests/unit/fanout-run.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exits 0.
- [ ] CHK-022 [P0] AC-007 holds: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` prints `"errors": []`.
- [ ] CHK-023 [P1] AC-006 holds: `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` exits 0.
- [ ] CHK-024 [P1] A bot child runs the deep command headlessly: `bots run <id> --repo <path>` on a scratch spec folder finishes and `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs list --limit 1` shows `trigger.kind` `bot`.
- [ ] CHK-025 [P1] The known drift was caught before it was fixed: the T011 output with the `benchmark/compiled-routing/` line of `benchmark/README.md` is saved in `scratch/`, with the line found recorded, since phase 011 edits that README before this phase.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each REQ names its class: R21, R54, R55 and R56 are `class-of-bug` (doc drift), R53 is `cross-consumer` (three writers) and R52 is `instance-only` (one recipe).
- [ ] CHK-FIX-002 [P0] Every run end writes a finished row: `rg -n 'appendRunIndexRow' .skilled/skills/system-deep-loop` prints the fan-out, close-out and loop writers.
- [ ] CHK-FIX-003 [P0] Every consumer of the checker's flags is updated: `rg -n 'check-documentation-drift' .skilled .github` lines each name a flag the script accepts.
- [ ] CHK-FIX-004 [P0] The fixer is guarded: the `check-documentation-drift.vitest.ts` escaping-path case passes and the unmarked-fence case is byte-identical.
- [ ] CHK-FIX-005 [P1] The matrix axes are listed: `rg -n 'Matrix axes' plan.md` prints two lines.
- [ ] CHK-FIX-006 [P1] The run index tests set `DEEP_LOOP_RUN_INDEX` and never write the real state file: `rg -n 'DEEP_LOOP_RUN_INDEX' .skilled/skills/system-deep-loop/runtime/tests/unit/run-index.vitest.ts` prints the setup.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to the closing commit: `git log -1 --format=%H` matches the commit the closure notes name.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or prompt reaches the run index: the `run-index.vitest.ts` field case asserts the row keys equal the REQ-005 list.
- [ ] CHK-031 [P0] `--fix` writes only inside the repository: the escaping-path fixture case exits 1 and writes nothing.
- [ ] CHK-032 [P1] The recipe keeps the bots sandbox cap: the filled `bot.txt` declares no `danger-full-access`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The script contract names the new flags: `rg -n -- '--wiring|--claims|--fix' .skilled/skills/system-deep-loop/runtime/references/script-interface-contract.md` prints a line.
- [ ] CHK-041 [P1] The hub README names the schedule path and the run list: `rg -n 'deep-loop-sweep|run-index.cjs list' .skilled/skills/system-deep-loop/README.md` prints two lines or more.
- [ ] CHK-042 [P2] `ARCHITECTURE.md` mentions the wiring and claims rules beside the drift check: `rg -n 'wiring' .skilled/skills/system-deep-loop/ARCHITECTURE.md` prints a line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Baselines and saved outputs stay in `scratch/`: `ls scratch` lists `runtime-suite-baseline.txt`.
- [ ] CHK-051 [P1] The run index file is gitignored: `git check-ignore .skilled/skills/.state/deep-loop/run-index.jsonl` prints the path.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | [ ]/13 |
| P1 Items | 14 | [ ]/14 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
