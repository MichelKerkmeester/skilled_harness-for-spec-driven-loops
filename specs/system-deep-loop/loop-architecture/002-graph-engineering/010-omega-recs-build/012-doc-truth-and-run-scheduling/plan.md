---
title: "Implementation Plan: Phase 12: doc-truth-and-run-scheduling"
description: "This phase grows the documentation drift check four rules (library wiring, verified-by and named paths, include markers with a fixer and a countable-facts registry) and adds a cross-run index with a bots recipe for scheduled deep runs. Each rule lands with fixture tests and runs inside the facts run that CI already calls."
trigger_phrases:
  - "doc truth and run scheduling plan"
  - "drift check wiring and claims plan"
  - "run index and scheduled run plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: doc-truth-and-run-scheduling

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts, YAML command assets and Markdown |
| **Framework** | Vitest 4 in the deep-loop runtime and in the bots runtime, `node --test` for the `/deep:loop` runner |
| **Storage** | `run-index.jsonl` under the gitignored `.skilled/skills/.state/deep-loop/` folder |
| **Testing** | Fixture trees spawned through `--facts-root=`, a temp `DEEP_LOOP_RUN_INDEX` file, the bots recipe gate |

### Overview
`check-documentation-drift.cjs` gains four rules inside `runFacts`, so the live-tree case that CI already runs enforces them: a wiring inventory compared with a `Wired` column, verified-by markers and a named-path rule, include markers with a fixer and a claims registry. A new `run-index.cjs` beside `fanout-pool.cjs` takes a started and a finished row from the fan-out runner, the single-executor close-out and the `/deep:loop` runner. A `deep-loop-sweep` recipe hands scheduling to the bots hub, which already owns cron installs, slot accounting and the lease. Code comments carry the durable why only, never a task id, finding id, R id or spec path.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Baseline at HEAD a6bb5252db2 (recorded before planning)

The drift check is not green today. Every "no regressions" claim in this phase compares against this block, not against a clean run.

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
```

The one full-run error is `report index mismatch`: `benchmark/reports/` holds four `2026-12-13--manual-testing-playbook--loop-conversations-*` folders that `benchmark/reports/README.md` does not link. It predates this phase and stays out of scope.

### Definition of Ready
- [ ] The facts baseline above reproduces: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` prints `"errors": []` and exits 0.
- [ ] The deep-loop runtime suite baseline is captured to scratch before the first edit: `npm --prefix .skilled/skills/system-deep-loop/runtime test` with its pass and fail counts written to `scratch/runtime-suite-baseline.txt`.
- [ ] The `/deep:loop` runner baseline is captured: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` with its `ℹ tests` and `ℹ fail` lines.
- [ ] Every other phase of `010-omega-recs-build` is built before this phase starts (the parent spec holds the full build order), so sibling 007 is merged before T024 starts (`git log --oneline -- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` shows its commit).

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `check-documentation-drift.cjs --facts` exits 0 with every new rule on.
- [ ] The full drift run reports no error beyond the baseline report index mismatch.
- [ ] The deep-loop runtime suite shows no new failure against `scratch/runtime-suite-baseline.txt`.
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` exits 0.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` passes after the YAML step.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One checker, rule per claim.

### Key Components
- **`check-documentation-drift.cjs`**: today `runFacts(root)` runs three rules over the facts docs [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:345-367]. It gains `libraryWiring(root)` and `factsWiringErrors`, `factsVerifiedByErrors`, `factsNamedPathErrors`, `factsIncludeErrors` with `applyIncludeFixes` and also `FACT_CLAIMS` with `factsClaimErrors`. One shared helper, `scanMarkers(lines)`, finds HTML comment markers and the fence that follows each. `parseArgs` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:64-84] accepts `--wiring`, `--claims` and `--fix`. Sibling 004 lands first with `factsGateStatusErrors`, which reads `doc-gate-status.json` and uses no HTML comment marker, and this phase adds its rules beside it.
- **`run-index.cjs`** (new, beside `fanout-pool.cjs`): `resolveRunIndexPath()`, `appendRunIndexRow(row)`, `readRunIndex()` and `foldRuns(rows, { isAlive })`, plus a CLI with `list` and `append`. It reuses `isLineageAlive` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:301] for the `interrupted` state.
- **Writers**: each run kind has exactly one writer pair. A fan-out run is written by `fanout-run.cjs` alone, under the run id it mints [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5201]: the started row lands after the `--preview` return and the aggregate-budget refusal and before the "no CLI lineages to spawn" early return, and the finished row lands at its three summary writes [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5490] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5616] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:6504] with `cost_usd` from `provider_cost_usd.total`. Its lineages and its root write no rows. A single-executor run gets its started row from a new step after `step_create_config` and after phase 007's `maxCostUsd` init refusal step in the two deep YAML assets, keyed on the session id with a null pid and the lock path, and its finished row after each of the four `stage` calls in `closeOut` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:395]. Both skip inside a fan-out run. A `/deep:loop` run gets its started row from a new step after `step_pin_contract` in `deep-loop.yaml` and its finished row from every `loop.cjs` path that appends a row and turns `getStatus` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960] to `done`, `capped` or `no_progress`, which is `record` and the final-verify run in `next` that phase 002 adds, both under `loopRunId(packetDir)`.
- **`deep-loop-sweep` recipe**: a cron bot modeled on `nightly-report/bot.txt`. Duplicate-free firing and no overlap come from the bots runtime [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:5-17] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12-14].

### Data Flow
Docs carry markers. The facts run walks the doc set, finds each marker with `scanMarkers`, resolves the source it names and compares, then adds each failure as a `facts:` error with file and line. `--fix` runs the same scan and writes marked fence bodies from source. For runs, a writer calls `appendRunIndexRow` with a started row when the run gets its id and a finished row when it ends. `run-index.cjs list` reads the file, folds by `run_id`, marks a started fan-out run with a dead pid `interrupted`, marks a started single-executor run `interrupted` only when its lock file is gone or stale and no finished row exists, never marks a loop run `interrupted` and prints JSON. A loop reopened by `rollback` and stopped again writes a second finished row, and `foldRuns` keeps the latest one. A bot fire starts the deep command inside a bot child, which sets `SKILLED_BOT_RUN_ID`, and the writer copies it into `trigger`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/scripts/check-documentation-drift.cjs` | Owns the facts rules and the flag set | Update | Fixture cases in `check-documentation-drift.vitest.ts` and the live-tree case |
| `runtime/lib/README.md` | Lists 40 domains by purpose only | Update | The wiring rule reports no row error |
| `runtime/references/state-format.md` | Shows three type excerpts that drifted | Update | `--fix` then a clean facts run |
| `README.md`, mode READMEs, `benchmark/README.md`, every `*/behavior-benchmark/scenarios/*.md` file | State commands, paths and counts | Update | The verified-by, named-path and claims rules report nothing |
| `runtime/manual-testing-playbook/` files, the research blocked-stop playbook file, `integration-points.md` and the two presentation assets | Name moved or missing paths | Update | The named-path rule reports nothing |
| `runtime/scripts/run-index.cjs` | Does not exist | Create | `run-index.vitest.ts` |
| `fanout-run.cjs`, `synthesis-closeout.cjs`, `loop.cjs`, the three deep YAML assets | Write per-run records inside the spec folder | Update | One started and one finished row per run in the writer tests, and one run for a fan-out with two lineages |
| `runtime/scripts/fanout-pool.cjs` | Writes the orchestration summary | Unchanged, not a consumer | `rg -n 'run-index' .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` prints nothing |
| `runtime/scripts/status.cjs` | Session-scoped graph status | Unchanged, not a consumer | ADR-009 |
| `system-skilled-bots/assets/recipes` and `recipe-gate.vitest.ts` | Six recipes and their gate | Update | The gate passes with seven |
| Bots `USER-GUIDE.md`, `feature-catalog.md`, `bot-definition.md`, `runtime/tests/README.md` | State the six-recipe count | Update | `rg -n -i 'six (shipped )?recipes' .skilled/skills/system-skilled-bots -g '!**/changelog/**'` prints nothing |
| `runtime/scripts/README.md`, `script-interface-contract.md` | Document scripts, flags and exit codes | Update | The named-file rule finds `run-index.cjs` |

Required inventories:
- Same-class producers of a run end: `rg -n 'writeOrchestrationSummary\(|synthesis_complete|synthesis_incomplete' .skilled/skills/system-deep-loop/runtime/scripts` and `rg -n "'no_progress'|'capped'|'done'" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Every site that ends a run writes a finished row.
- Consumers of the checker's flags: `rg -n 'check-documentation-drift' .skilled .github`. Today the hub README, `ARCHITECTURE.md`, `runtime/scripts/README.md`, `script-interface-contract.md`, two vitest files and changelogs name it.
- Matrix axes for the doc rules: marker kind (verified-by, include, n), marker state (well formed, malformed, dangling), source state (present, missing, out of range, unknown symbol, differing body), doc location (facts docs, benchmark README, behavior-benchmark scenario, skipped segment).
- Matrix axes for the run index: runner (fan-out with lineages, single, loop), end (normal, empty tick, signal stop, all failed, killed, preview, budget refusal), trigger (operator, bot), cost (known, unknown).
- Algorithm invariant: the facts run is read-only, a fence the check cannot tie to a marker is never rewritten and a run the index reports as `finished` has a finished row written by its own runner.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

This phase builds after every other phase in the parent's build graph: 001 and 004 start with no dependency, 002 and 010 after 001, 005 after 004, 003 after 002, 006 and 008 after 004 and 005, 007 after 003, 005 and 006, 011 after 003, 008 and 010, 009 after 004, 005, 007 and 008, and 012 after every other phase. The parent spec (`../spec.md`) holds the full order. Setup reproduces the baseline, captures the suite counts and checks that 007 is merged. Implementation follows `tasks.md` in six work packages: WP1 the shared marker scan and R21 wiring, WP2 R54 verified-by and named paths, WP3 R55 include and `--fix`, WP4 R56 claims, WP5 R53 run index, WP6 R52 recipe. WP1 to WP4 share one file and go in order. WP5 and WP6 can run beside them, and WP6 needs WP5's trigger field. The `loop.cjs` task in WP5 goes last. Verification reruns the whole runtime suite, the runner tests, the recipe gate, the contract drift check and strict validation.

Edit order against siblings: in `check-documentation-drift.cjs`, 004 lands first and adds factsGateStatusErrors and doc-gate-status.json. This phase then adds scanMarkers and its rules to the runFacts rule list beside that rule. It leaves the gate-status rule and its JSON map unchanged, because that map uses no HTML comment marker. In `fanout-run.cjs`, build after 008 and 009, because their hunks sit near the same summary writes and the started row must follow 009's preflight. `fanout-pool.cjs` is 008's alone.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Wiring trace, verified-by, named paths, include and `--fix`, claims, new flags | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/check-documentation-drift.vitest.ts tests/unit/typo-flags.vitest.ts` |
| Unit | Run index append, fold, interrupted state, filters, null cost, trigger | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/run-index.vitest.ts` |
| Integration | Finished rows from the fan-out runner and the close-out | `npm --prefix .skilled/skills/system-deep-loop/runtime test -- tests/unit/fanout-run.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` |
| Integration | Finished row from the `/deep:loop` runner | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` |
| Contract | YAML step and runtime mirrors | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` |
| Gate | Recipe fills and passes the definition checker | `npm --prefix .skilled/skills/system-skilled-bots/runtime test -- tests/recipe-gate.vitest.ts` |
| Live tree | Every new rule on the real docs | `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` |
| Regression | Whole runtime suite against the baseline | `npm --prefix .skilled/skills/system-deep-loop/runtime test` |
| Manual | One scheduled fire end to end | `bots run <id> --repo <path>` on a scratch spec folder, then `node .skilled/skills/system-deep-loop/runtime/scripts/run-index.cjs list --limit 1` |

Each rule lands with a happy path and one failure case per surface. The fixture for R21 holds a script that requires `lib/a`, `lib/a` importing `lib/b`, `lib/c` reached only by `import type` and an unreferenced `lib/d`. The R54 fixture copies the known drift shapes: a `benchmark/README.md` naming a missing `benchmark/compiled-routing/<run-label>/`, a scenario whose JSON `fixture` value names a missing `.opencode/specs/...` tree and a JSON `prompt` value carrying a missing `--spec-folder=<path>`, plus exempt `runtime/database/` and bare `.opencode/specs/` tokens. The run index tests point `DEEP_LOOP_RUN_INDEX` at a temp file and inject `isAlive` and the lock staleness check.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Deep-loop runtime vitest and its node_modules | Internal | Green, installed by the worktree provisioning, with `npm --prefix .skilled/skills/system-deep-loop/runtime ci` only as a fallback when node_modules is missing | No rule can be proven |
| Bots runtime vitest | Internal | Green once `npm --prefix .skilled/skills/system-skilled-bots/runtime ci` runs | The recipe stays unproven |
| Every other phase built (012 builds last, per the parent spec) | Internal | Yellow | The phase does not start |
| Sibling 007 merged | Internal | Yellow | T024 stays `[B]` |
| Siblings 004, 005, 006, 008 and 009 | Internal | Yellow | Built before this phase starts, so their hunks are in place |
| A `cli-codex` login for the manual fire | External | Yellow | CHK-024 stays open and the recipe is not called working |

No new package dependency. The checker keeps to `node:fs` and `node:path`.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The facts run fails on a doc that is true, a writer breaks a run's exit code or the recipe gate fails.
- **Procedure**: Revert the work package's commit. The doc rules and the run index are additive, so a revert removes them without a migration. Delete `.skilled/skills/.state/deep-loop/run-index.jsonl` if its rows are unwanted, since it is gitignored. After reverting a YAML edit, rerun `compile-command-contracts.cjs --write` for each affected command and `check-contract-drift.cjs`. The mirrors are symlinks and need no regeneration.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──┐
   └────► WP5 (loop.cjs task after 007) ──► WP6 ──┴──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Every other phase built (parent spec build order) | WP1, WP5 |
| WP1 marker scan and wiring | Setup | WP2 |
| WP2 verified-by and named paths | WP1 | WP3 |
| WP3 include and fix | WP2 | WP4 |
| WP4 claims | WP3 | Verification |
| WP5 run index | Setup, and 007 for its last task | WP6 |
| WP6 recipe | WP5 | Verification |
| Verification | WP4, WP6 | Phase handoff |
<!-- /ANCHOR:phase-deps -->

---
