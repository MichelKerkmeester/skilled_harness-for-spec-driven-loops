---
title: "Implementation Plan: Phase 3: loop-scorer-isolation"
description: "This phase adds three opt-in loop.md lines and one guidance section to the loop runner. trials grades a noisy item over repeated runs with Wilson bounds, verify from pinned runs a copy of the approved scorer, isolate runs a mutating item in a throwaway copy and the held-out guidance keeps diagnosis data apart from the score."
trigger_phrases:
  - "loop scorer isolation plan"
  - "trials wilson plan"
  - "pinned verify plan"
  - "isolated workspace plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: loop-scorer-isolation

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, YAML and Markdown |
| **Framework** | Node test runner (`node:test`) |
| **Storage** | `loop-state.jsonl`, one append-only JSON line per row, plus `<packet>/.loop-pinned/` in pinned mode |
| **Testing** | `node --test` over the deep-loop script tests, then strict spec validation |

### Overview
`loop.cjs` gains three parsers beside `parseBaselineSkips` and `parseFailureCap`, a `runVerify` that takes `{ cwd, env }`, a trial loop around that run, a pinned store and a workspace copy with an apply step. A new pure module `trial-stats.cjs` holds the Wilson math. Every rule is opt-in, adds fields to existing rows and no row kind, and lands with a happy path and a failure case in the node suite.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 002 has landed: `rg -n "function isWorkRow|function treeFingerprint" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` prints two lines and `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs start --packet /nonexistent --item x` prints a usage or missing-directory error, not `unknown subcommand`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `ℹ fail 0` and the count is written into T002 before the first edit.
- [ ] The four study rows resolve: `rg -c '^\| R(27|28|33|35) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exits 0 with `ℹ fail 0` and a count at or above the T002 count.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Opt-in contract lines on one runner.

### Key Components
- **`loop.cjs`**: owns `parseLoop`, `checkPacket`, `runVerify`, `captureBaselineIfNeeded`, `runRunner` and phase 002's `start`. It gains `parseTrials`, `parseVerifyFrom`, `parseIsolate`, `ensurePinnedCopy`, `assertPinnedCopy`, `createWorkspace` and `applyWorkspace`.
- **`trial-stats.cjs`**: pure `wilsonInterval(successes, runs, z)` and `compareTrials(candidate, baseline)`. It keeps the Wilson rule out of `loop.cjs` so it can be tested on its own. Both functions are exported. `wilsonInterval` returns `{ lower, upper }`, takes z as a parameter and is the one Wilson helper in the hub, because phase 011's `compare-variants.cjs` requires it with its own `--z`.
- **`deep-loop.yaml`**: offers the new lines at the contract gate and passes an isolated item's workspace path to the executor as its working directory.

### Data Flow
`check` parses the three lines and refuses bad forms. In pinned mode `next`, `record` or `start` fills `.loop-pinned/` from the live protected files once the approved-contract check passes, and `rebind` refills it after its row is appended. `status`, `check`, `rollback`, `review` and `review-prompt` never write the store. `next` captures the baseline, n runs for a trials item. `start` makes the throwaway copy for an isolated item and prints its path. The executor writes the copy or, for a plain item, the live tree. `record --run` builds `{ cwd, env }` from the item's mode, checks a pinned store, runs the verify once or n times, decides by exit or by `compareTrials`, then for an isolated pass checks the live fingerprint and applies the diff before it appends the row.

### REQ approach
- **REQ-001 opt-in default**: every new branch keys off a parsed line. `runVerify(command, { cwd, env })` keeps `cwd` at `binding.project_root` and `env` at a copy of `process.env` with `LOOP_PINNED_DIR` deleted when no line applies, and with `LOOP_PINNED_DIR` set to the store only in pinned mode [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1141-1157].
- **REQ-002 trials (R27)**: `parseTrials(loopText, items, errors)` beside `parseBaselineSkips` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:355-378], returned as `trials` from `checkPacket` like `baselineSkips` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:596]. A shared `runTrials(command, n, options)` returns `{ runs, passes, exits, output_tail, duration_ms }` with the last failing run's tail so phase 002's failure signature keeps meaning. `captureBaselineIfNeeded` and the `record --run` branch call it for a trials item. The baseline refusal [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1393-1401] is skipped for a trials item and `compareTrials` decides instead. `verify.exit` stays the exit of the last run so old readers still parse.
- **REQ-003 held-out (R28)**: a `### Self-Improvement Loops` subsection in `SKILL.md` after Verification Integrity [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:69-77] with a fenced example `loop.md`, and one paragraph in `README.md` near the optional lines [SOURCE: .skilled/skills/system-deep-loop/deep-loop/README.md:63]. A test reads the fence out of `SKILL.md`, writes it with a matching `goal.md` and the files its `protected:` line names into a temp packet created with `createPacket(t, goal, loop, { git: true })` so protected paths resolve against the packet and expects `check` to print `ok: true`.
- **REQ-004 pinned (R33)**: `parseVerifyFrom(loopText, errors)` beside `parseFailureCap` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:380-394]. `checkPacket` refuses pinned mode with no `protected:` line or a mutating verify without the variable. `ensurePinnedCopy` runs in `runRunner` for `next`, `record` and `start` after `contractChangeReason` returns null [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1323-1335], and in the `rebind` branch only after every refusal, including phase 001's `--require-review`, has passed and the rebind row is appended. It never runs for `status`, which phase 002 keeps read-only, or for phase 001's `review`. `assertPinnedCopy` runs right before every pinned verify run, phase 002's final verify included. checkPacket returns it as `verifyFrom`, set only when the line is present.
- **REQ-005 isolate (R35)**: `parseIsolate(loopText, items, errors)`. checkPacket returns it as `isolate`, set only when the line is present. `createWorkspace` is called from phase 002's `start` for an isolated item: list files with `git ls-files -co --exclude-standard` from the project root, leaving out the two runner-owned paths `<packet_path>/loop-state.jsonl` and `<packet_path>/.loop-pinned`, copy them into a directory made with `fs.mkdtempSync(path.join(os.tmpdir(), "loop-workspace-"))`, skipping a listed path that no longer exists in the live tree so an earlier deletion carries into the copy as an absence, run `git init`, `git add -A` and one commit inside the copy, and store `{ path, live_fingerprint }` on the `started` row. The fingerprint comes from phase 002's `treeFingerprint` over the item's `scope:` paths when declared, else over the whole tree minus the runner-owned files, listed once with `git ls-files -co --exclude-standard -- . ":(exclude)<packet_path>/loop-state.jsonl" ":(exclude)<packet_path>/.loop-pinned"` (with `<packet_path>` as `.` when the packet is the git root), and never passed back to git as per-file arguments. Every git call inside the copy runs with `-c core.hooksPath=/dev/null -c user.name=deep-loop -c user.email=deep-loop@localhost -c commit.gpgsign=false`, and the base commit uses `commit --no-verify -q -m base`, so no user or repository hook runs and no identity is needed. `record --run` reads the open workspace from the latest `started` row for the unit. `applyWorkspace` runs `git -C <copy> add -A` and `diff --cached --binary`, compares the fingerprint, runs `git apply --check` then `git apply --binary` in the live root and removes the copy. A failed verify removes the copy after the row is written, a refused apply keeps it and prints its path, and the next `start` for the unit removes any earlier copy still on disk. The record row's `tree` from phase 002 is computed from the live project root after `applyWorkspace` succeeds, never from the copy, so an applied pass is not reported `stale`. On a failed verify or a refused apply it is computed from the untouched live tree.
- **REQ-006 docs**: the contract doc optional-lines table [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:63-65], refusal table [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:75-97], row fields [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:141-151] and the cwd and project root text [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:51] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:173], the gate offers [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:24-28] and the dispatch and run rule [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:94-104].

Code comments carry no task ids, finding ids or spec paths. They state the reason, such as why the trial floor is 4.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `deep-loop/scripts/loop.cjs` | Parses the contract, runs verifies, writes rows | Update | Node tests per REQ |
| `deep-loop/scripts/trial-stats.cjs` | Does not exist | Create | `trial-stats.test.cjs` |
| `deep-loop/references/loop-contract.md` | Lists lines, refusals and row fields | Update | `rg -n 'trials:|verify from:|isolate:'` prints each line |
| `deep-loop/SKILL.md` and `README.md` | Describe the run cycle and integrity rules | Update | The doc example test and `rg -n -i 'held-out'` |
| `commands/deep/assets/deep-loop.yaml` | Offers lines and dispatches executors | Update | the suite's yaml assertions pass |
| `deep-loop/feature-catalog` and `manual-testing-playbook` | Index guards and scenarios | Update | Playbook package validator with `--package` prints `PASS ... violations=0` |
| `.claude/commands/deep/loop.md` and other mirrors | Mirror the command doc | Not a consumer | The plan edits no command doc, so no mirror changes |

Required inventories:
- Same-class producers of a verify run: `rg -n 'runVerify\(' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Every call takes the new options object, baseline, record and phase 002's final verify.
- Consumers of row fields: `rg -n 'verify\.exit|output_tail|timed_out' .skilled/skills/system-deep-loop .skilled/commands/deep`. A trials row keeps `exit`, `timed_out` and `output_tail` so each consumer still reads it.
- Matrix axes: item mode (plain, trials, pinned, isolated, trials plus pinned, isolated plus pinned), verify behaviour (deterministic fail then pass, always pass, alternating, timeout), store state (missing, matching, tampered), live tree state during isolation (unchanged, changed), loop shape (list, graph, rotation with areas).
- Algorithm invariant: a verified row exists only when the runner observed the runs it counts, from bytes the approved contract pinned when pinned mode is on, and for an isolated item only when the applied diff equals the diff it verified.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms phase 002 landed, records the suite count and re-cites every line this plan names, because 002 moves them.

Implementation follows `tasks.md` in this order. WP1 builds `trial-stats.cjs` and its tests, then wires trials into the runner. WP2 changes `runVerify` to take `{ cwd, env }` and builds pinned mode. WP3 builds isolation on that options object and on phase 002's `start`. WP4 writes the held-out guidance and its doc example test. WP5 updates the contract doc, the mode docs, the workflow, the catalog and the playbook once the runner behaviour is settled.

Verification reruns the node suite, the contract drift check and the playbook validator, then closes the packet with strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `wilsonInterval` known values and `compareTrials` | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs` |
| Unit | `trials:`, `verify from:` and `isolate:` parsing, runs, refusals and row fields, and the SKILL.md example check | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` |
| Regression | Every existing rule keeps its message, exit code and run count | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` |
| Contract | Workflow asset agrees with the command contract | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` |
| Scenario | The three new playbook scenarios parse and link | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` prints a `PASS ... violations=0` line |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation --strict` |

Tests to add, each failing for a reason no current test catches:
- `trial-stats.test.cjs`: 4 of 4 against 0 of 4 passes, 3 of 3 against 0 of 3 fails, 8 of 10 against 3 of 10 fails, 9 of 10 against 2 of 10 passes, 0 runs returns the interval 0 to 1.
- Trials: a counter-file verify that alternates records `failed` though some runs pass. A verify that fails before the change and passes after records `verified` with `trials.runs` equal to n. A plain item still runs once, counted through a counter file. `check` refuses n of 3 and 21, an unknown id, a repeated id, a read-only item and an item that is also baseline-skipped.
- Doc example: the fenced loop in `SKILL.md` passes `check`.
- Pinned: a scorer at `grader/score.cjs` requires `./helper.cjs` and only the scorer is protected. In live mode an edited helper lets the verify pass. In pinned mode the stored scorer cannot load the helper and the verify fails. A tampered stored copy refuses the next record with the path named and writes no row. `check` refuses pinned mode without `protected:` and a mutating verify without the variable. Live mode creates no store.
- Isolate: a pass lands the file in the live tree with `applied: true` and a diff hash and removes the copy. A failure leaves the live tree byte-identical with `applied: false`. A live write after `start` refuses the pass. An uncommitted live change appears in the copy. A plain item's verify still prints the project root from `pwd`. An unscoped isolated pass applies its diff both when the packet is the git root and when it sits in a subdirectory of the project root. A failure removes its copy. A `record --run` with no open workspace refuses.
- Workflow: the `deep-loop workflow offers the scorer isolation lines` test reads `deep-loop.yaml` and finds the three offers and the workspace path in the dispatch step.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 `isWorkRow` | Internal | Planned, builds first | None for this phase, which adds no row kind |
| Phase 002 `start`, `treeFingerprint`, `verify.duration_ms`, `final verify:` | Internal | Planned, builds before this phase | REQ-005 falls back to `next` creating the copy and to a fingerprint over the whole tree minus the runner-owned files |
| Phase 010 `ofx-loop-001` | Internal | Planned, any order | REQ-003 keeps its doc example test. The pointer to the fixture lives in phase 010's `framework.md`, never in `SKILL.md` or `README.md`. |
| Phase 011 R29 compare | Internal consumer | Planned, after this phase and 010 | Requires the exported `wilsonInterval`, so its signature is frozen once this phase lands |
| git on PATH | External | Available | Isolation needs `git ls-files`, `git init` and `git apply` |

No new package dependency is planned. `trial-stats.cjs` uses no module at all.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A packet without the new lines behaves differently from the T002 baseline, an existing refusal changes its message or exit code, or an isolated apply writes the live tree after a failed verify.
- **Procedure**: Revert the commits for `loop.cjs`, `trial-stats.cjs`, the two test files and the docs, then rerun `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/`. No state migration is needed because old rows lack the new fields and readers treat a missing field as today's behaviour. Remove any `<packet>/.loop-pinned/` folder a test packet left behind.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 trials ──► WP2 pinned ──► WP3 isolate ──► WP4 held-out ──► WP5 docs ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 002 landed | WP1 |
| WP1 trials | Setup | WP2 |
| WP2 pinned | WP1, because both wrap `runVerify` | WP3 |
| WP3 isolate | WP2 `runVerify` options, phase 002 `start` | WP4 |
| WP4 held-out | `protected:` from R1 | WP5 |
| WP5 docs and workflow | WP1 to WP4 | Verification |
| Verification | WP5 | Phase 007 |
<!-- /ANCHOR:phase-deps -->
