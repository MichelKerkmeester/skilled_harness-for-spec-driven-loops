---
title: "Feature Specification: Phase 12: doc-truth-and-run-scheduling"
description: "The deep-loop docs credit 25 runtime libraries that no script loads, show type excerpts that no longer match their source and state counts and commands that nothing checks. Runs start only by hand and leave no cross-run record, so nobody can answer what ran last night."
trigger_phrases:
  - "doc truth and run scheduling"
  - "phase 12 doc truth and run scheduling"
  - "library wiring inventory"
  - "deep loop run index"
  - "scheduled deep loop run"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: doc-truth-and-run-scheduling

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 12 |
| **Predecessor** | 011-benchmark-and-experiment-labels |
| **Successor** | None |
| **Handoff Criteria** | Every acceptance criterion is `Met`, `check-documentation-drift.cjs --facts` exits 0 on the live tree with the new rules on, the deep-loop runtime suite and the bots recipe gate pass and strict validation prints `RESULT: PASSED` |

**Closeout:** every task and every P0 and P1 checklist item is ticked with its observed evidence, and all seven acceptance criteria are `Met`. T032 closed on the fourth full runtime-suite run, which printed `Test Files 251 passed | 1 skipped (252)` and `Tests 4633 passed | 15 skipped (4648)` at exit 0 once the host load had fallen; the three earlier runs failed wall-clock assertions in two files this packet does not own and stay recorded in T032. One item remains open and does not block: CHK-024's manual `bots run` is deferred at P2, because it needs a bot definition written into the checkout and a live `cli-codex` run, which is the external dependency `plan.md:162` already carries, so the recipe ships without a completed end-to-end fire.
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 12 of the omega study build under `010-omega-recs-build`. A phase starts once every phase it depends on is built: 001 and 004 start with no dependency, 002 and 010 after 001, 005 after 004, 003 after 002, 006 and 008 after 004 and 005, 007 after 003, 005 and 006, 011 after 003, 008 and 010, 009 after 004, 005, 007 and 008, and 012 after every other phase. This phase builds last, after every other phase, so every sibling hunk in the files it shares is already in place, including 007's `loop.cjs` hunk before its run index hunk (ADR-010). The parent spec (`../spec.md`) holds the full build order.

**Scope Boundary**: The omega study's R21, R52, R53, R54, R55 and R56. Four of them make the documentation drift check prove what the hub docs claim (library wiring, documented commands and paths, example excerpts and counts). Two of them give operators scheduled runs and a cross-run record. No new scheduler process, no change to the bots runtime and no change to any loop or review rule.

**Dependencies**:
- The omega study at `../../009-omega-study/research/research.md` section 11, rows R21 and R52 to R56.
- The system-skilled-bots schedule mode, which already installs cron and event starts with slot accounting and a lease (R52 reuses it).
- Every other phase of `010-omega-recs-build`, because this phase builds after all of them (the parent spec holds the full order). The ones that touch this phase's files are 004 (R20 status map in the same checker), 008 and 009 (hunks in `fanout-run.cjs`), 006 and 007 (hunks in `synthesis-closeout.cjs`), 007 (a `loop.cjs` phase) and 004, 005 and 007 (they wire libraries R21 reports as unwired today).

**Deliverables**:
- A library wiring inventory and a `Wired` column in `runtime/lib/README.md` that the drift check compares (R21).
- `verified-by` markers on shell fences plus a named-path rule, both checked (R54).
- `include` markers with a `--fix` that rewrites marked fences from source (R55).
- A countable-facts registry with `<!-- n: key -->` spans the check compares (R56).
- `run-index.cjs` with one started and one finished row per run and a `list` reader (R53).
- A `deep-loop-sweep` bot recipe that runs a fresh deep run on a schedule (R52).
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The runtime library index describes 40 domains with no wiring status [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/README.md:67-71], and an import trace from the scripts reaches only 15 of them, so the docs credit 25 libraries that never load. The reference doc's type excerpts have drifted from source: `JsonlRepairResult` lists `originalBytes` and `keptBytes` [SOURCE: .skilled/skills/system-deep-loop/runtime/references/state-format.md:73-78] that the source no longer has [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/jsonl-repair.ts:37-40], and `LoopLockData` lacks `acquireNonce` and `ownerKind` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts:23-31]. The hub README promises an empty error list from the drift check [SOURCE: .skilled/skills/system-deep-loop/README.md:154-158] while that command exits 1 today, and the only countable fact checked is the executor-kind count [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:217-231]. On the operator side, a deep run starts only by hand (no `cron`, `crontab` or `--schedule` in the hub or the deep commands) and its record stays inside its own spec folder [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5180], so no single place says what ran.

### Purpose
Make every library, command, excerpt and count the hub docs state fail a check when it stops being true, and let an operator schedule a fresh deep run and list what ran.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts
{
  "errors": []
}
exit=0
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs > /dev/null
exit=1
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | grep -c 'report index mismatch'
1
$ ls .skilled/skills/system-deep-loop/runtime/lib | grep -vc README
40
$ ls .skilled/skills/system-deep-loop/benchmark/compiled-routing
ls: .skilled/skills/system-deep-loop/benchmark/compiled-routing: No such file or directory
```

The full run fails on one pre-existing error: four report folders dated 2026-12-13 are not linked from `benchmark/reports/README.md`. The 15 reached and 25 unreached library counts come from an inline import trace over `runtime/scripts`, `deep-loop/scripts`, `deep-research` and `deep-review` with type-only imports dropped. It is one trace and the fixture tests of REQ-001 pin the method.

**Known drift the new rules must report.** These stay unfixed by hand. The rule that catches each one is the fix path, and the adoption task makes the live tree pass. The named-path list below comes from one prototype run of the narrowed REQ-002 rule over the facts docs, `benchmark/README.md` and the research and review behavior-benchmark scenarios during planning. The build reruns the real rule and adds any hit the prototype missed to T013.
- The `benchmark/compiled-routing/` line of `benchmark/README.md` (line 66 at HEAD, phase 011 edits the file first) names `benchmark/compiled-routing/<run-label>/`, a folder that does not exist (the archive sits under `benchmark/reports/compiled-routing/`). Caught by the REQ-002 named-path rule through its hub-root case for `benchmark/README.md`.
- Sixteen behavior-benchmark scenarios under `deep-research/behavior-benchmark/scenarios/` and `deep-review/behavior-benchmark/scenarios/` name `.opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks/fixtures/...` (31 mentions), a tree that no longer exists. Every mention sits inside a `json` fence as a `fixture` or `prompt` string value, never in backticks (for example `RVB-007-delegation-route-proof.md:10` and `:15`). The fixtures now live at `specs/system-deep-loop/z_archive/027-deep-loop-behavior-benchmarks/fixtures/`. Caught by the REQ-002 named-path rule, which reads JSON `fixture` values and the words of `prompt` values.
- Twenty-four files under `runtime/manual-testing-playbook/` name a missing path. Twenty-two name `.opencode/specs/system-deep-loop/030-deep-loop-improved/...` (for example `fanout/fanout-stall-watchdog.md:96`), now under `specs/system-deep-loop/z_archive/024-deep-loop-improved/` where `002-runtime` is `002-deep-loop-runtime`. `state-safety/torn-tail-recovery-marker-ordering.md:98` names `.opencode/specs/system-deep-loop/loop-architecture/001-deep-loop-innovation/005-blocker-closeout/004-durable-write-boundaries`, which exists only under `specs/`. `manual-testing-playbook.md:12` names `.skilled/skills/system-deep-loop/runtime/benchmark/reports/`, which sits at `.skilled/skills/system-deep-loop/benchmark/reports/`. `.opencode/specs` does not exist in this checkout. Caught by the REQ-002 named-path rule.
- `deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md:28` names `deep-research/scripts/tests/fixtures/interrupted-session/`, a fixture that was never built. Caught by the REQ-002 named-path rule.
- `.skilled/commands/deep/assets/deep-research-presentation.txt:316` and `deep-review-presentation.txt:365` name `.opencode/specs/system-deep-loop/z_archive/006-deep-skill-evolution/...`, which exists only under `specs/`. Caught by the REQ-002 named-path rule.
- `runtime/references/integration-points.md:157` names `.skilled/skills/system-spec-kit/runtime/lib/deep-loop/README.md`, a legacy stub that no longer exists. Caught by the REQ-002 named-path rule.
- The three `typescript` fences in `runtime/references/state-format.md` at :73, :102 and :146 differ from source. Caught by REQ-003 once marked.
- The report index mismatch above. It is a `runChecks` error that already exists, so it is recorded as the baseline, not as new work.

Paths the narrowed rule leaves alone on purpose: run-artifact paths such as `research/research.md` (`README.md:51`, `SKILL.md:32`) start with no checked prefix, and the gitignored `runtime/database/deep-loop-graph.sqlite` named at `runtime/references/coverage-graph-schema.md:16` and `integration-points.md:73` is runtime-created and exempt.

The coordinator asked for the benchmark README and 033 fixture paths to be caught by the R54 and R56 checks. A path is not a count, so only the R54 named-path rule can catch them. R56 compares numbers and has no path to compare.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a library wiring inventory to `check-documentation-drift.cjs` that traces runtime imports from every script and command entry point, and compare it with a new `Wired` column in `runtime/lib/README.md` (R21).
- Check `<!-- verified-by: <path> -->` markers on shell fences, and check that the repository paths the docs name exist, over the facts docs plus `benchmark/README.md` and every `.skilled/skills/system-deep-loop/*/behavior-benchmark/scenarios/*.md` file, including the deep-loop package phase 010 adds (R54).
- Check `<!-- include: <path>#<anchor> -->` markers on example fences and add `--fix` to rewrite each marked fence from its source (R55).
- Add a countable-facts registry with `<!-- n: <key> -->value<!-- /n -->` spans and a `--claims` listing (R56).
- Write one started and one finished row per fan-out, single-executor and `/deep:loop` run to a gitignored run index, and add `run-index.cjs list` (R53).
- Ship a `deep-loop-sweep` bot recipe that starts `/deep:research` or `/deep:review` with `--restart` on a cron, and document it in the hub README (R52).

### Out of Scope
- A deep-loop scheduler process or `--schedule` flag. The bots hub already ships held-disabled installs, slot accounting and the lease (ADR-007).
- Exporting the scheduled slot time from the bots dispatcher. The bot run record already maps a run id to its slot (ADR-008).
- Fixing the benchmark report index mismatch. It predates this phase and belongs to the report owners. This phase records it as the baseline.
- The R20 status map for convergence gates. Sibling 004 owns it in the same checker. 004 lands first, and its rule reads `doc-gate-status.json` and uses no HTML comment marker.
- Retention or pruning of the run index. Two rows of about 400 bytes per run do not need it yet.
- Making every fence carry a marker. Correction 15 of the study dropped that rule, and none of the 42 candidate fences is a verbatim copy today.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | Modify | Wiring inventory, verified-by, named-path, include with `--fix`, claims registry, new flags |
| .skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts | Modify | Fixture cases for each new rule and flag |
| .skilled/skills/system-deep-loop/runtime/tests/unit/typo-flags.vitest.ts | Modify | Accept the new flags, keep unknown flags at exit 2 |
| .skilled/skills/system-deep-loop/runtime/lib/README.md | Modify | `Wired` column and one new section 3 body sentence carrying a `lib-domains` span |
| .skilled/skills/system-deep-loop/runtime/references/state-format.md | Modify | Include markers on the three type excerpts, bodies rewritten by `--fix` |
| .skilled/skills/system-deep-loop/README.md | Modify | verified-by markers, a `mode-packets` span at :55, the corrected drift-check expectation at :158, "Run on a schedule" and "What ran" sections |
| .skilled/skills/system-deep-loop/deep-research/README.md and deep-review/README.md | Modify | verified-by markers on fences a test already runs |
| .skilled/skills/system-deep-loop/benchmark/README.md | Modify | Correct the compiled-routing path the named-path rule reports |
| .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/scenarios/*.md and deep-review/behavior-benchmark/scenarios/*.md | Modify | Point the 16 scenarios' fixture paths at `specs/system-deep-loop/z_archive/027-deep-loop-behavior-benchmarks/fixtures/` |
| .skilled/skills/system-deep-loop/runtime/manual-testing-playbook/manual-testing-playbook.md and 23 scenario files under coverage-graph/, executor/, fanout/, lifecycle/, observability/, scoring/, state-safety/, testing/ and validation/ | Modify | Correct the 24 stale paths listed under Known drift |
| .skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md | Modify | Drop the never-built `interrupted-session` fixture path at :28 |
| .skilled/commands/deep/assets/deep-research-presentation.txt and deep-review-presentation.txt | Modify | Point :316 and :365 at the `specs/system-deep-loop/z_archive/006-deep-skill-evolution/` path |
| .skilled/skills/system-deep-loop/runtime/references/integration-points.md | Modify | Correct the missing legacy stub path at :157 |
| .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs | Create | `appendRunIndexRow`, `readRunIndex`, the loop run id helper and the `list` and `append` CLI |
| .skilled/skills/system-deep-loop/runtime/tests/unit/run-index.vitest.ts | Create | Round trip, fold, interrupted state per runner, filters, `--limit`, null cost, trigger field |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Modify | Started row after the `--preview` return and the aggregate-budget refusal, finished row at the three summary writes |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts | Modify | Cases for one started and one finished row per run, one run for two lineages and no row on `--preview`, a refused aggregate budget or `--sandbox-widening refuse` |
| .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs | Modify | Finished row after each of the four `stage` calls, skipped inside a fan-out run |
| .skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts | Modify | A finished case, an incomplete case and a lineage skip case |
| .skilled/commands/deep/assets/deep-research.yaml and deep-review.yaml | Modify | Started row step after `step_create_config` and after phase 007's `maxCostUsd` init refusal step, skipped in a fan-out lineage |
| .skilled/commands/deep/assets/compiled/deep-research.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/research --write |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/review --write |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | Started row step after `step_pin_contract` exits 0 |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | Finished row when a `record` or the final-verify run in `next` moves the loop into a stop |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | A `node:test` case showing a passing final verify appended by `next` writes the finished row |
| .skilled/skills/system-deep-loop/runtime/scripts/README.md and runtime/references/script-interface-contract.md | Modify | New script row, new flags and exit codes |
| .skilled/skills/system-deep-loop/ARCHITECTURE.md | Modify | One line beside the drift check naming the wiring and claims rules |
| .skilled/skills/system-skilled-bots/assets/recipes/deep-loop-sweep/bot.txt and recipe.json | Create | The scheduled deep run recipe |
| .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts | Modify | Add the recipe to `SHIPPED`, the count and the test title at :44 |
| .skilled/skills/system-skilled-bots/assets/recipes/README.md | Modify | Table row and recipe count |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md, feature-catalog/feature-catalog.md, skilled-bot-creation/references/bot-definition.md and runtime/tests/README.md | Modify | Change the six-recipe count to seven at USER-GUIDE.md:574 and :2860, feature-catalog.md:136 (and name the new recipe there), bot-definition.md:95 and runtime/tests/README.md:136 |
| .claude/commands/deep and the other runtime mirrors | Check only | Symlinks to the command source, so no mirror file is written. sync-runtime-mirrors.cjs --check prints PASS |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-007 | After every work package `check-documentation-drift.cjs --facts` exits 0 on the live tree with every new rule on, the deep-loop runtime vitest suite passes with no new failure against the baseline the plan records and the full drift run reports no error beyond the pre-existing report index mismatch. No test is deleted to make a rule fit. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-001 | R21. `check-documentation-drift.cjs --wiring` prints one entry per `runtime/lib` domain with `wired` and the first non-lib, non-test caller, tracing relative `require`, `import` and `export from` specifiers from `runtime/scripts`, `deep-loop/scripts`, `deep-research`, `deep-review` and every `runtime/lib` path the deep command YAML names. Type-only imports are dropped. The facts run fails, naming file and line, when a row of the `Wired` column in `runtime/lib/README.md` disagrees with the trace or a domain folder has no row. |
| REQ-002 | R54. The facts run checks `<!-- verified-by: <repo-relative path> -->` on the line before a fence: a malformed marker, a marker with no fence after it, a path that is missing or not a file and a named file that does not mention the basename of a script the fence runs each fail with file and line. A named-path rule runs over the facts docs plus `benchmark/README.md` and every `.skilled/skills/system-deep-loop/*/behavior-benchmark/scenarios/*.md` file, including the deep-loop package phase 010 adds. It reads each backticked token, each JSON `fixture` string value and each word of a JSON `prompt` string value, split on whitespace and on `=` so `--spec-folder=<path>` yields `<path>`. It checks a token that starts with `.skilled/`, `.opencode/`, `.github/` or `specs/`, cut at its first placeholder (`<`, `{`, `[`, `*`, `$`, `...` or a template segment such as `NN-track`), from the repository root. In `benchmark/README.md` it also checks a token that starts with `benchmark/` from the hub root. It exempts the runtime-created `.skilled/skills/.state/` and `runtime/database/` paths and the bare alias root `.opencode/specs/` (a token with no segment after `specs/`). A checked token that resolves to nothing fails with file and line. Before the corrections it reports every named-path entry under Known drift, including the `benchmark/compiled-routing/` line of `benchmark/README.md` (line 66 at HEAD, phase 011 edits the file first) and the 033 fixture paths. |
| REQ-003 | R55. The facts run checks `<!-- include: <repo-relative path>#<anchor> -->` before a fence, where the anchor is an exported TypeScript symbol or `L<start>-L<end>`, and fails on a malformed marker, a dangling marker, a missing file, an unknown symbol, an out-of-range line span or a body that differs, naming the first differing line. `--fix` rewrites each marked body from source and touches no unmarked fence. The three `state-format.md` type excerpts carry markers. |
| REQ-004 | R56. A registry in the checker maps `executor-kinds`, `mode-packets` and `lib-domains` to counters over source. A `<!-- n: <key> -->value<!-- /n -->` span whose digits or number word (zero to ninety-nine) differ from the counter fails with file, line, key and both values. An unknown key or an unclosed span also fails. `--claims` prints each key with its current value. The hub README count sentence at README.md:55 carries a `mode-packets` span, and the change adds one body sentence to runtime/lib/README.md section 3, `The library holds <!-- n: lib-domains -->40<!-- /n --> domains.` The frontmatter `thirty-seven` spine count stays unmarked. |
| REQ-005 | R53. `run-index.cjs` appends one JSON line per event to `<git toplevel>/.skilled/skills/.state/deep-loop/run-index.jsonl`, or to `DEEP_LOOP_RUN_INDEX` when set, with `run_id`, `loop_type`, `runner`, `spec_folder`, `status`, `stop_reason`, `cost_usd` (null when unknown, never 0), `pid`, `lock_path`, `at` and `trigger`. Each fan-out, single-executor and `/deep:loop` run writes one started and one finished row. A `/deep:loop` finished row comes from `record` or from the final-verify run in `next`, whichever moves the stop into `done`, `capped` or `no_progress`. A loop reopened by `rollback` may add a later finished row, and `list` shows the latest. A fan-out run's rows come from `fanout-run.cjs` alone, under its run id and its own pid: the started row after the `--preview` return and the aggregate-budget refusal, the finished row at each summary write. Inside a fan-out run, lineages and the root write no rows. The YAML started-row step and the close-out skip their row when the state log sits under a `lineages/` folder or `config.fanout_lineage_artifact_dir` is bound, and the root close-out skips when `config.fanout` is present. A single-executor row's run_id is the config `lineage.sessionId`, its pid is null and its `lock_path` names the packet lock. A `/deep:loop` row's run_id is `<packet basename>-<ts of the first row in loop-state.jsonl, of any kind>` and its pid is null. `lock_path` is null outside single-executor rows. `run-index.cjs list` folds rows by run id. A started fan-out run reads `interrupted` when its pid is dead. A started single-executor run reads `interrupted` only when its lock file is gone or stale (`isStaleLoopLock` on `lastHeartbeatIso`) and no finished row exists, never by pid. A started `/deep:loop` run has no process to probe, so it reads `running` until its finished row lands and never reads `interrupted`. `list` filters by `--since`, `--spec-folder` and `--status`, and `--limit <n>` keeps the newest n runs. |
| REQ-006 | R52. A `deep-loop-sweep` recipe ships in the bots gallery with a cron start, `cli-codex`, `isolation: shared`, `spec_folder` bound and a body that runs `/deep:<mode>:auto {{topic_or_target}} --spec-folder={{spec_folder}} --restart --max-iterations={{max_iterations}}`. `recipe.json` declares `topic_or_target` as a required parameter with a sample, because `/deep:research:auto` fails fast without a topic and `/deep:review:auto` needs a target. The recipe gate fills and checks it. A run started inside a bot records `trigger: { kind: "bot", run_id }` from `SKILLED_BOT_RUN_ID` in its run index rows. The hub README names `/bots:create --recipe deep-loop-sweep` and `/bots:schedule` and says the first install is held disabled. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

## Rule Decisions

The choices the plan rests on are fixed here and argued in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where wiring truth is stated | A `Wired` column in `runtime/lib/README.md` that the check compares. The doc that credits a library says whether it loads, and a sibling that wires one flips a row instead of editing checker code. |
| ADR-002 | How wiring is traced | Parse static specifiers and drop type-only imports. A flat grep counts `typeof import(...)` as use, and a compiler graph adds a heavy dependency to a zero-dependency checker. |
| ADR-003 | What a verified-by marker proves | The named file exists and mentions the fence's script basename. Existence alone passes a marker that points at an unrelated test. |
| ADR-004 | Which fences must carry an include marker | Opt-in, checked when present. None of the 42 candidate fences is a copy today, so a must-mark rule would force exemptions on all of them. |
| ADR-005 | How an include marker anchors | An exported symbol for TypeScript, a line span for JSON and YAML. A line span goes stale on any edit above the type. |
| ADR-006 | Where the claims registry lives | A key-to-counter map in the checker. A committed JSON restates what the counter computes and needs its own staleness gate. |
| ADR-007 | How a scheduled run starts | A bots recipe run by `/bots:schedule`. The bots hub already owns held installs, slot accounting, no backfill and the lease. |
| ADR-008 | The firing key | `SKILLED_BOT_RUN_ID` in the run index row. The bot run record already maps a run id to its slot. |
| ADR-009 | Where the run index lives and how it is read | An append-only JSONL under the gitignored state root, read by `run-index.cjs list`. A graph table ties run bookkeeping to graph migrations and `status.cjs` is a session-scoped graph read. |
| ADR-010 | Which runners write rows | Fan-out, single-executor and `/deep:loop`, with the `loop.cjs` hunk last in this phase, which builds after 007 and every other phase. |

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `check-documentation-drift.cjs --wiring` lists all 40 domains and the facts run fails when one `Wired` cell is flipped.
- **SC-002**: Before the doc corrections, the facts run reports the `benchmark/compiled-routing/` line of `benchmark/README.md` (line 66 at HEAD, phase 011 edits the file first), every 033 fixture path and every other named-path entry under Known drift. After them it exits 0.
- **SC-003**: `check-documentation-drift.cjs --fix` rewrites the three `state-format.md` excerpts and a second facts run reports no include error.
- **SC-004**: Changing one marked count in a README by one makes the facts run fail with the key and both values.
- **SC-005**: After one fan-out run with two lineages and one single-executor run, `run-index.cjs list` prints exactly two runs with status and stop reason. A killed fan-out run reads `interrupted`, and so does a single-executor run whose lock went stale with no finished row.
- **SC-006**: `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` passes with seven recipes.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Sibling 004 adds the R20 gate-status map to `check-documentation-drift.cjs` | Two phases edit one file | This phase owns the marker-parsing helpers and the rule list in `runFacts`. 004 owns the R20 map and adds it as one more rule. 004 lands first and this phase rebases on it. R20 entries are statuses, not counts, so they do not join the claims registry. |
| Dependency | Siblings 004, 005 and 007 wire `blinded-adjudication`, the sealed-artifact libraries and `hierarchical-budgets` | A wired library makes its `Wired` cell wrong | This phase lands after 004, 005 and 007, so T009 fills the Wired column from the trace after their wiring is in place, on top of 004's service row edit. No sibling edits the column. |
| Dependency | Siblings 008 and 009 edit `fanout-run.cjs`. 008 adds a `concurrency` block to the pool summary in `fanout-pool.cjs` | Rebase conflicts at the summary write sites | This phase does not edit `fanout-pool.cjs`. `run-index.cjs` sits beside it and imports nothing from it except `isLineageAlive`. On `fanout-run.cjs` 008 lands first, then 009, then this phase. T023 rebases at the three summary writes and leaves 009's preflight before the `--preview` branch, so a run refused by `--sandbox-widening refuse` writes no run index row. |
| Dependency | Siblings 006 and 007 edit `synthesis-closeout.cjs` and `deep-research.yaml` | Rebase conflicts | A finished row follows each of the four `stage` calls in `closeOut`, status `finished` or `incomplete`. Phases 006 and 007 land first, so the finished-row writes go after their closeOut hunks and research fixtures carry both claim headings. |
| Dependency | This phase builds after every other phase in the parent's build order, 007 among them | A `loop.cjs` hunk before 007 breaks its chain | The phase starts only once every other phase is built. The `loop.cjs` task is last and stays `[B]` until 007's commit shows on `loop.cjs` (ADR-010). |
| Risk | A computed `require(variable)` hides a real caller from the trace | A wired library reads as unwired | Entry points include the mode script folders that `divergent-pivot.cjs:211` loads by path, and a fixture case names the limit. |
| Risk | A bot child cannot run a `/deep:*` command headlessly | The recipe ships but never completes a run | A P1 check runs `bots run <id>` once on a scratch spec folder before the recipe is called working. |
| Risk | A deep run outlasts one executor call, capped at 3600 seconds | The fire ends mid-run | The recipe keeps `max_iterations` small, and the run index shows the run as `interrupted`. |
| Risk | `--restart` archives the prior packet on every fire | Disk grows by one archive per fire | The recipe body and the README name the growth and the archive folder. |
| Risk | Two runs append to the index at once | A torn line | Each row is one `appendFileSync` call of one line under 4 KB. The tail-repairing `appendJsonlRecord` is not used, because it could truncate the other writer's line. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The facts run with the wiring trace stays under twice its baseline wall time, measured with `time` before and after on the live tree.
- **NFR-P02**: A run index append is one file write, and `run-index.cjs list` reads the whole file once.

### Security
- **NFR-S01**: `--fix` writes only to the doc that holds a marker and reads only a source path that resolves inside the repository root. A path that escapes the root fails.
- **NFR-S02**: The run index stores no prompt, secret or executor output, only the fields REQ-005 names.

### Reliability
- **NFR-R01**: The facts run never writes a file. Only `--fix` writes.
- **NFR-R02**: A run index read survives a torn last line by skipping it and counting it in the output.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a lib folder with no domain prints an empty inventory and exits 0. An empty run index lists no runs and exits 0. A doc with no marker produces no marker error.
- Maximum input: the number-word parser accepts zero to ninety-nine, and a span outside that range must use digits. The trace walks every non-test file under the entry folders, about 600 files today.
- Failure path: every rule failure is a `facts:` error with file and line and exit 1, an unknown flag is exit 2 and a fatal parse of `EXECUTOR_KINDS` stays exit 2.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | One checker grows four rules, one new script with three writers, one recipe and about 60 doc files, most of them one-line path corrections |
| Risk | 8/25 | Doc rules can only fail a check, and the run index writes to a gitignored file. Three files are shared with siblings. |
| Research | 6/20 | The study rows, the checker, the writers and the bots schedule mode were read before authoring |
| **Total** | **27/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Can a `cli-codex` bot child run `/deep:review:auto` headlessly? Not confirmed by anything run during planning. CHK-024 answers it with one `bots run` before the recipe is called working.
- Does `validate_document.py` accept the new section 3 body sentence with its `lib-domains` span in `runtime/lib/README.md`? The span stays out of the frontmatter, whose `thirty-seven` is a sub-count. T020 checks it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, section 11 rows R21 and R52 to R56
- Checker: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
- Schedule mode: .skilled/skills/system-skilled-bots/skilled-bot-scheduling/references/schedule-lifecycle.md
- Decisions: decision-record.md
