---
title: "Tasks: Phase 3: loop-scorer-isolation"
description: "Ordered tasks for the trials, pinned, isolate and held-out rules. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "loop scorer isolation tasks"
  - "trials pinned isolate tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: loop-scorer-isolation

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

Two shell variables shorten the commands below. `SUITE` is `.skilled/skills/system-deep-loop/deep-loop/scripts/tests`. `RUNNER` is `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the four study rows resolve (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^\| R(27|28|33|35) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4. Evidence: the command printed 4.
- [x] T002 Record the suite count after phase 002 and before the first edit (`SUITE`). Verify: `node --test SUITE/` prints `ℹ fail 0` and the `ℹ tests` count is written into this task. Recorded count: 177. Evidence: the command printed `ℹ tests 177` and `ℹ fail 0`.
- [x] T003 Confirm phase 002 landed and re-cite the moved lines in `plan.md` (`RUNNER`). Verify: `rg -n 'function isWorkRow|function treeFingerprint|function runVerify|function captureBaselineIfNeeded' RUNNER` prints four lines. REQ-001. Evidence: the command printed four lines and every moved `loop.cjs` citation in `plan.md` was re-cited.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Repeated trials (REQ-002, R27)

- [x] T004 Create and export `wilsonInterval(successes, runs, z)`, returning `{ lower, upper }`, and `compareTrials(candidate, baseline)` with no module imports (`.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs`). Verify: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` exits 0 and, from the repository root, `node -e "console.log(typeof require('./.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs').wilsonInterval)"` prints `function`. REQ-002. Evidence: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` exited 0 and the `node -e` type check printed `function`.
- [x] T005 Test the known values and the compare rule: 4 of 4 over 0 of 4 passes, 3 of 3 over 0 of 3 fails, 8 of 10 over 3 of 10 fails, 9 of 10 over 2 of 10 passes, 0 runs gives 0 to 1 (`SUITE/trial-stats.test.cjs`). Verify: `node --test SUITE/trial-stats.test.cjs` prints `ℹ fail 0`. REQ-002. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs` printed `ℹ pass 5` and `ℹ fail 0`.
- [x] T006 Add `parseTrials` and return `trials` from `checkPacket`, refusing an unknown or repeated id, n outside 4 to 20, a read-only item and an item also on a `baseline: skip` line (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `check refuses bad trials lines` test passes. REQ-002. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 51 - check refuses bad trials lines` and `# fail 0`.
- [x] T007 Add `runTrials` and call it from `captureBaselineIfNeeded` and the `record --run` branch for a trials item, storing `verify.trials` and deciding by `compareTrials` instead of the single-run baseline refusal (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `a flaky trials verify records failed` and `a real change on a trials item records verified` tests pass. REQ-002. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 52 - a flaky trials verify records failed`, `ok 53 - a real change on a trials item records verified` and `# fail 0`.
- [x] T008 Prove a plain item still runs once and still meets the single-run baseline refusal (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `a plain item runs its verify once` test passes. REQ-001. Evidence: the same command printed `ok 54 - a plain item runs its verify once` and `# fail 0`.

### WP2: Pinned scorer copy (REQ-004, R33)

- [x] T009 Change `runVerify` to take `{ cwd, env }` and update every caller without changing the plain path (`RUNNER`). Verify: `node --test SUITE/` prints `ℹ fail 0` with the T002 count. REQ-001. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `# tests 188`, `# fail 0` and `ok 67 - a live verify never sees a parent LOOP_PINNED_DIR` on 2026-12-13.
- [x] T010 Add `parseVerifyFrom` and refuse pinned mode with no `protected:` line or a mutating verify that does not name `LOOP_PINNED_DIR` (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `check refuses pinned mode without protected files` test passes. REQ-004. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 56 - check refuses pinned mode without protected files` and `# fail 0` on 2026-12-13.
- [x] T011 Add `ensurePinnedCopy` to `next`, `record` and `start` after the approved-contract check, and to `rebind` after its row is appended, and `assertPinnedCopy` before every pinned run, setting `LOOP_PINNED_DIR` and `verify.scorer: pinned` (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `a tampered pinned copy refuses the record` test passes, and the new `status in pinned mode writes no store` and `a refused rebind leaves the store unchanged` tests pass. REQ-004. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 57 - a tampered pinned copy refuses the record`, `ok 58 - status in pinned mode writes no store`, `ok 59 - a refused rebind leaves the store unchanged` and `# fail 0` on 2026-12-13.
- [x] T012 Prove the unlisted-helper case in both modes and that live mode creates no store (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `pinned mode fails closed on an unlisted scorer import` test passes. REQ-004. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 60 - pinned mode fails closed on an unlisted scorer import` and `# fail 0` on 2026-12-13.

### WP3: Isolated workspace (REQ-005, R35)

- [x] T013 Add `parseIsolate`, refusing an unknown, repeated or read-only id (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `check refuses bad isolate lines` test passes. REQ-005. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 61 - check refuses bad isolate lines` and `# fail 0` on 2026-12-13.
- [x] T014 Add `createWorkspace` to phase 002's `start` for an isolated item, storing `workspace.path` and `workspace.live_fingerprint` on the `started` row and printing the path (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `start copies uncommitted live files into the workspace` test passes. REQ-005. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 174 - start copies uncommitted live files into the workspace` and `# fail 0` on 2026-12-13.
- [x] T015 Run an isolated item's verify in its copy and add `applyWorkspace`, which refuses on a changed live fingerprint or a failed `git apply --check` and otherwise applies the binary diff and removes the copy (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `an isolated pass applies its diff`, `an isolated failure leaves the live tree untouched` and `a live write during isolation refuses the pass` tests pass, along with `an unscoped isolated pass applies its diff` run twice, once in the default `createPacket({ git: true })` layout where the packet is the git root and once with the packet in a subdirectory of the project root, `an isolated failure removes its copy` and `record without an open workspace refuses`, and the new `an applied isolated pass is not stale` test passes, with the item declared on a `scope:` line. REQ-005. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 184 - an unscoped isolated pass applies its diff when the packet is the git root`, `ok 185 - an unscoped isolated pass applies its diff when the packet is in a subdirectory`, `ok 186 - an applied isolated pass is not stale`, `ok 187 - a plain item verify still runs in the project root` and `# fail 0` on 2026-12-13.
- [x] T016 Pass the workspace path as the executor's working directory and add the gate offers for `trials:`, `verify from: pinned` and `isolate:` with its dependency caveat (`.skilled/commands/deep/assets/deep-loop.yaml`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `deep-loop workflow offers the scorer isolation lines` test passes. That test reads WORKFLOW_PATH and asserts that step_draft_packet offers `trials:`, `verify from: pinned` and `isolate:` and that step_dispatch_ready passes the workspace path. REQ-005. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | grep -E '^# fail 0$|^ok [0-9]+ - deep-loop workflow offers the scorer isolation lines$' && node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `ok 97 - deep-loop workflow offers the scorer isolation lines`, `# fail 0` and `[CONTRACT DRIFT] OK commands=2` with exit 0 on 2026-12-13.

### WP4: Held-out guidance (REQ-003, R28)

- [x] T017 [P] Write the Self-Improvement Loops subsection with one fenced example loop whose `protected:` line names the held-out files and the scorer (`.skilled/skills/system-deep-loop/deep-loop/SKILL.md`). Verify: `rg -n -i 'held-out' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints at least two lines and `rg -n "ofx-|outcome-keys|outcome-fixtures" .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints nothing. REQ-003. Evidence: `rg -n -i 'held-out' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` printed four lines, and the `! rg -n 'ofx-|outcome-keys|outcome-fixtures'` check matched nothing (exit 0) on 2026-12-13. The `outcome-keys/` tree is staged out of the checkout for a run, so the loaded `SKILL.md` cannot point at a key tree.
- [x] T018 [P] Add the matching paragraph (`.skilled/skills/system-deep-loop/deep-loop/README.md`). Verify: `rg -n -i 'held-out' .skilled/skills/system-deep-loop/deep-loop/README.md` prints at least one line and `rg -n "ofx-|outcome-keys|outcome-fixtures" .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints nothing. REQ-003. Evidence: `rg -n -i 'held-out' ...README.md && ! rg -n 'ofx-|outcome-keys|outcome-fixtures' ...SKILL.md ...README.md` printed `71:A loop that improves a scorer... held-out set...` and exited 0 on 2026-12-13.
- [x] T019 Test that the fenced example passes `check` (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `the SKILL.md self-improvement example passes check` test passes. REQ-003. Evidence: `node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `ok 189 - the SKILL.md self-improvement example passes check` and `# fail 0` on 2026-12-13.

### WP5: Docs, catalog and playbook (REQ-006)

- [x] T020 Document the three lines, their refusals, the `verify.trials`, `verify.scorer` and `workspace` fields and the cwd rules (`.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md`). Verify: `rg -c 'trials:|verify from:|isolate:' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 3 or more. REQ-006. Evidence: `rg -c ...` printed `17` (exit 0) on 2026-12-13.
- [x] T021 State the three lines in Verification Integrity and the run cycle (`.skilled/skills/system-deep-loop/deep-loop/SKILL.md`). Verify: `rg -c 'trials:|verify from:|isolate:' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints 3 or more. REQ-006. Evidence: `rg -c ... SKILL.md && node --test --test-reporter=tap .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | grep -E '^# fail 0$|^ok [0-9]+ - the SKILL.md self-improvement example passes check$'` printed `6`, `ok 189 - the SKILL.md self-improvement example passes check` and `# fail 0` on 2026-12-13.
- [x] T022 [P] Add the two guard entries, extend the protected-files entry with pinned mode and index both (`.skilled/skills/system-deep-loop/deep-loop/feature-catalog/`). Verify: `rg -c 'noisy-verify-trials|isolated-workspace' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints 2 or more. REQ-006. Evidence: `rg -c 'noisy-verify-trials.md|isolated-workspace.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` printed `2` (exit 0) on 2026-12-13.
- [x] T023 [P] Add the three scenarios and register them (`.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` prints a `PASS ... violations=0` line. REQ-006. Evidence: the command printed `PASS package=system-deep-loop/deep-loop tier=FAIL_CLOSED scenarios=36 categories=6 operator=36 routing_gold_excluded=0 violations=0 warnings=0` (exit 0) on 2026-12-13.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T024 Run the whole deep-loop node suite (`SUITE/`). Verify: `node --test SUITE/` prints `ℹ fail 0` and a `ℹ tests` count at or above the T002 count. REQ-001. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 222`, `ℹ pass 222` and `ℹ fail 0` on 2026-12-14, above the 177 recorded at T002.
- [x] T025 Parse both scripts (`RUNNER`, `trial-stats.cjs`). Verify: `node --check RUNNER && node --check .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` exits 0. REQ-001. Evidence: the command exited 0 with no output on 2026-12-14.
- [x] T026 Rerun the contract drift check (`.skilled/commands/deep`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`. REQ-006. Evidence: the command printed `[CONTRACT DRIFT] OK commands=2` and exited 0 on 2026-12-14.
- [x] T027 Close the packet with a strict validation run (`003-loop-scorer-isolation`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation --strict` prints `RESULT: PASSED`. Evidence: the command printed `RESULT: PASSED` with `Summary: Errors: 0  Warnings: 0` on 2026-12-14.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T027 all carry `[x]` with the command and result line that proved them on 2026-12-14.
- [x] No `[B]` blocked tasks remaining. Evidence: `rg -n '\[B\]' tasks.md` finds no task line.
- [x] Each of the four rules holds a happy path and a failure case in the node suite. Evidence: trials `ok 52` (flaky records failed) and `ok 53` (real change records verified); pinned `ok 62` (unlisted import fails closed) and `ok 58` (tampered copy refused); isolate `ok 191` (applied pass) and `ok 192` (failure leaves the live tree untouched); held-out `ok 205` (the documented example passes `check`) with `ok 56` proving live mode ignores a parent `LOOP_PINNED_DIR`.
- [x] `node --test SUITE/` prints `ℹ fail 0` and strict validation prints `RESULT: PASSED`. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 222` and `ℹ fail 0`; `validate.sh ... --strict` printed `RESULT: PASSED` on 2026-12-14.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` table rows R27, R28, R33 and R35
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

- [x] CHK-001 [P0] Phase 002 has landed: `rg -n 'function isWorkRow|function treeFingerprint' RUNNER` prints two lines. | Evidence: the command printed `1150:function treeFingerprint` and `1903:function isWorkRow` on 2026-12-14.
- [x] CHK-002 [P0] The rule choices are decided: `rg -c 'ADR-00[1-6]' spec.md` prints 6 or more. | Evidence: the command printed `7` on 2026-12-14.
- [x] CHK-003 [P1] The suite is green before the first edit: `node --test SUITE/` prints `ℹ fail 0`. | Evidence: T002 records `ℹ tests 177` and `ℹ fail 0` before the first edit; the close-out suite printed `ℹ tests 222` and `ℹ fail 0` on 2026-12-14.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Both scripts parse: `node --check RUNNER && node --check .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` exits 0. | Evidence: the command exited 0 with no output on 2026-12-14.
- [x] CHK-011 [P0] `trial-stats.cjs` imports nothing: `rg -n 'require\(' .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` prints nothing. | Evidence: the command exited 1 with no output on 2026-12-14.
- [x] CHK-012 [P1] Every verify run goes through the options object: `rg -n 'runVerify\(' RUNNER` prints only calls that pass `{ cwd, env }`. | Evidence: `verifyOptions` builds `{ cwd, env }` at `loop.cjs:2434` and adds `beforeRun` only in pinned mode; the call sites pass `options` or `verifyOptions(...)` at `loop.cjs:2463`, `2539`, `2549`, `2582`, `3115` and `3129`.
- [x] CHK-013 [P1] No comment carries a task id, finding id or spec path: `rg -n 'T0[0-9][0-9]|REQ-|ADR-|R(27|28|33|35)\b|specs/' RUNNER .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs` prints nothing. | Evidence: the command exited 1 with no output on 2026-12-14.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-001 holds: the plain-item tests pass and `node --test SUITE/` prints `ℹ fail 0` at or above the T002 count. | Evidence: `ok 55 - a plain item runs its verify once` and `ok 204 - a plain item verify still runs in the project root`; the suite printed `ℹ tests 222` and `ℹ fail 0` on 2026-12-14.
- [x] CHK-021 [P0] AC-002 and AC-004 hold: `node --test SUITE/trial-stats.test.cjs SUITE/loop.test.cjs` prints `ℹ fail 0` with the trials and pinned tests listed. | Evidence: the command printed `# tests 210`, `# pass 210` and `# fail 0` on 2026-12-14, listing `ok 51` to `ok 64` for the trials and pinned tests and `ok 205` for the held-out example.
- [x] CHK-022 [P0] AC-005 holds: the seven isolate tests from T014 and T015 pass in `node --test SUITE/loop.test.cjs`. | Evidence: `ok 181 - start copies uncommitted live files into the workspace`, `ok 191 - an isolated pass applies its diff`, `ok 192 - an isolated failure leaves the live tree untouched`, `ok 193 - a live write during isolation refuses the pass`, `ok 194 - an isolated failure removes its copy`, `ok 200 - record without an open workspace refuses`, `ok 201` and `ok 202 - an unscoped isolated pass applies its diff` (git root and subdirectory) and `ok 203 - an applied isolated pass is not stale` on 2026-12-14.
- [x] CHK-023 [P1] AC-003 holds: the SKILL.md example test passes. | Evidence: `ok 205 - the SKILL.md self-improvement example passes check` on 2026-12-14.
- [x] CHK-024 [P1] A timed-out trial counts as a failed run: `node --test SUITE/loop.test.cjs` lists the new `a timed out trial counts as a failure` test as passing with `LOOP_VERIFY_TIMEOUT_MS` lowered. | Evidence: `ok 64 - a timed out trial counts as a failure`; the test sets `LOOP_VERIFY_TIMEOUT_MS: '300'` and asserts `trials.exits` of `[0, null, 0, 0]`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each REQ names its class: `rg -n 'REQ-00[1-6]' spec.md` prints each requirement with its R id or role. | Evidence: the command printed REQ-001 to REQ-006 at `spec.md:150` to `spec.md:160`, each with its R id or role on 2026-12-14.
- [x] CHK-FIX-002 [P0] Every producer of a verify run takes the item's mode: `rg -n 'runVerify\(|runTrials\(' RUNNER` prints the baseline, record and final verify calls. | Evidence: baseline `loop.cjs:2539` and `2549`, final verify `loop.cjs:2582`, record `loop.cjs:3115` and `3129`, each passing `verifyOptions(...)`, and the shared runner at `loop.cjs:2463`.
- [x] CHK-FIX-003 [P0] Every consumer of `verify.exit` still parses a trials row: `rg -n 'verify\.exit' .skilled/skills/system-deep-loop .skilled/commands/deep` prints only sites a test covers. | Evidence: the only runner read is the baseline-passed guard at `loop.cjs:3160`, covered by `ok 65 - record --run lazily captures a passed baseline and refuses verification`; every other hit is contract, presentation, playbook text or a test assertion.
- [x] CHK-FIX-004 [P0] Path handling is adversarial-tested: the pinned store refuses a tampered copy and the apply step refuses a changed live tree, both listed as passing in `node --test SUITE/loop.test.cjs`. | Evidence: `ok 58 - a tampered pinned copy refuses the record` and `ok 193 - a live write during isolation refuses the pass` on 2026-12-14.
- [x] CHK-FIX-005 [P1] The matrix axes are listed: `rg -n 'Matrix axes' plan.md` prints one line. | Evidence: the command printed `97:- Matrix axes: item mode (plain, trials, pinned, isolated, trials plus pinned, isolated plus pinned), ...` on 2026-12-14.
- [x] CHK-FIX-006 [P1] Process-wide state is tested: a test sets `LOOP_PINNED_DIR` in the parent environment and a live-mode verify does not see a store path from it. | Evidence: `ok 56 - a live verify never sees a parent LOOP_PINNED_DIR`; the test passes `{ env: { LOOP_PINNED_DIR: pinnedDir } }` and the verify asserts the variable is empty.
- [ ] CHK-FIX-007 [P2] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit the phase handoff names. [DEFERRED: no handoff document in this packet names a commit, and the close-out is not committed when this checklist is written; `git log -1 --format=%H` printed `2945cd75d71` at close-out on 2026-12-14 while the phase build commits are `f5efeb70779` and `48ccd917cd4`.]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No branch or git worktree is created by isolation: `rg -n 'worktree add|checkout -b|switch -c|git branch' RUNNER` prints nothing. | Evidence: the command exited 1 with no output on 2026-12-14.
- [x] CHK-031 [P0] Stored pinned bytes are checked before each run: `rg -n 'assertPinnedCopy' RUNNER` prints the definition and a call before each pinned run. | Evidence: the definition is at `loop.cjs:1443` and `verifyOptions` wires it as `options.beforeRun` at `loop.cjs:2442`; `runVerify` invokes `beforeRun` before every spawn at `loop.cjs:2408`.
- [x] CHK-032 [P1] The throwaway copy lives outside the project root: the `createWorkspace` test asserts the path is not under the project root. | Evidence: `start copies uncommitted live files into the workspace` asserts `path.relative(packetDir, row.workspace.path).startsWith('..')` and `path.dirname(row.workspace.path) === path.resolve(os.tmpdir())`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The contract doc names every new line: `rg -c 'trials:|verify from:|isolate:' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 3 or more. | Evidence: the command printed `17` on 2026-12-14.
- [x] CHK-041 [P1] The docs state the read non-claim: `rg -n -i 'cannot see|cannot observe' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints the held-out line. | Evidence: the command printed `91:The runner cannot see which files an executor reads, ...` on 2026-12-14.
- [x] CHK-042 [P2] The catalog links both new guards: `rg -c 'noisy-verify-trials.md|isolated-workspace.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints 2. | Evidence: the command printed `2` on 2026-12-14.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Tests leave no store or copy behind: after `node --test SUITE/`, `ls "${TMPDIR:-/tmp}" | rg -c '^loop-workspace-'` prints 0. | Evidence: after the full suite finished its 222-test run on 2026-12-14, the command printed no count and exited 1, with no `loop-workspace-*` entry in the temp directory.
- [x] CHK-051 [P1] The new test file sits beside the others: `ls SUITE` lists `trial-stats.test.cjs`. | Evidence: `ls .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `loop-patterns.test.cjs`, `loop.test.cjs` and `trial-stats.test.cjs`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 13/13 |
| P1 Items | 12 | 12/12 |
| P2 Items | 2 | 1/2 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
