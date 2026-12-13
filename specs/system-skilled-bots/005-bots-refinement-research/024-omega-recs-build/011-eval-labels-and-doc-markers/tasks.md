---
title: "Tasks: Phase 11: eval-labels-and-doc-markers"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "eval labels and doc markers tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: eval-labels-and-doc-markers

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

`S` is `.skilled/skills/system-skilled-bots`. `R` is `$S/runtime`. `T` is `$R/tests`. `K` is `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`, the deep-loop checker. `P` is `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs`, the shared recorder. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task runs a bots verb, an executor, `cargo` or a network call.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Prove the dependency gate (worktree root). Verify: the gate command in `plan.md` section 2 exits 0. Stop here if it exits 1.
- [ ] T002 Find the exported `verified-by` rule (`$K`). Verify: `node -e "console.log(Object.keys(require('./$K')))"` prints a function name that runs the rule over a file list, recorded in `goal.md` section 4. If none, mark `[B]` per plan.md's Blocked Task Protocol.
- [ ] T003 Record the baselines (`$R`, `$K`). Verify: `(cd $R && npx vitest run --no-coverage)` passed and failed counts and the error list of `node $K --facts` are written in `goal.md` section 4 as `Baseline`.
- [ ] T004 Re-read the ten fence lines against the merged HEAD (`$S/README.md`, `$S/INSTALL-GUIDE.md`, `$S/USER-GUIDE.md`). Verify: `rg -n -B1 'parent-skill-check.cjs|bots.cjs setup --check|bot-check.cjs \.|recipe-instantiate.cjs' $S/README.md $S/INSTALL-GUIDE.md $S/USER-GUIDE.md` prints each planned fence, and any moved line is noted in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Write the marker case first (`$T/doc-truth-markers.vitest.ts`). Verify: `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts)` fails on the marker count case, since no guide carries a marker yet.
- [ ] T006 Write the two broken-marker cases (`$T/doc-truth-markers.vitest.ts`). Verify: both pass against temp copies, and the file holds no marker regex of its own (`rg -n 'verified-by:\s' $T/doc-truth-markers.vitest.ts` finds only fixture strings).
- [ ] T007 Write the recorder label case (`$T/doc-truth-markers.vitest.ts`). Verify: it fails because `$S/benchmark/README.md` has no recording fence yet.
- [ ] T008 Add the marker before `README.md:102` (`$S/README.md`). Verify: `grep -c 'verified-by' $S/README.md` prints 1.
- [ ] T009 [P] Add the three markers to the install guide (`$S/INSTALL-GUIDE.md`). Verify: `grep -c 'verified-by' $S/INSTALL-GUIDE.md` prints 3.
- [ ] T010 [P] Add the six markers to the user guide (`$S/USER-GUIDE.md`). Verify: `grep -c 'verified-by' $S/USER-GUIDE.md` prints 6.
- [ ] T011 Add the "Recording a run" section with its marked fence (`$S/benchmark/README.md`). Verify: `rg -n -e '--grader' -e '--evidence-class' -e 'fake-executor' -e 'live-provider' $S/benchmark/README.md` prints at least four lines.
- [ ] T012 Amend the completion line (`$S/manual-testing-playbook/manual-testing-playbook.md`). Verify: `sed -n 12p $S/manual-testing-playbook/manual-testing-playbook.md | rg -c -e '--grader' -e '--evidence-class'` prints 1.
- [ ] T013 List the new test (`$T/README.md`). Verify: `rg -n 'doc-truth-markers' $T/README.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T014 Run the new test (`$T/doc-truth-markers.vitest.ts`). Verify: `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts)` prints 0 failed.
- [ ] T015 Run the tests the markers name (`$T`). Verify: `(cd $R && npx vitest run tests/bot-check.vitest.ts tests/cli-setup.vitest.ts tests/recipe-gate.vitest.ts)` prints 0 failed, and `node --test .skilled/commands/doctor/scripts/tests/parent-skill-check-invariants.test.cjs` prints `fail 0`.
- [ ] T016 Run typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] T017 Confirm the deep-loop facts run is unchanged (`$K`). Verify: `node $K --facts` prints the same error list as the T003 baseline.
- [ ] T018 Check the scope (all changed files). Verify: `git diff --name-only <base>..` lists only the seven files in spec.md's Files to Change.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] Ten fences carry a checked `verified-by` marker and the benchmark README documents the label flags
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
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

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 7.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P0] The 010/011 and 010/012 merges are in the build worktree. Verify: the plan.md section 2 gate exits 0.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|010/01|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] The test holds no marker parser of its own. Verify: code review of `$T/doc-truth-markers.vitest.ts` finds no regex over `verified-by` outside fixture strings.
- [ ] CHK-013 [P1] The test follows the bots test pattern. Verify: it imports `tempDir` and `cleanupTemp` from `./support.js`, as `recipe-gate.vitest.ts:18` does.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] Each new case failed before its doc edit. Verify: `goal.md` section 4 records the failing run from T005 and T007.
- [ ] CHK-022 [P1] The edge cases in spec.md each have a case. Verify: the empty, broken-target and missing-basename cases print 0 failed.
- [ ] CHK-023 [P1] No test reaches the network or an executor. Verify: `rg -n -e 'https?://' -e 'bots.cjs\x27, \[' $T/doc-truth-markers.vitest.ts` finds no call target.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [ ] CHK-031 [P0] The recorder fixture holds no credential or vault value. Verify: code review of the fixture finds only scenario ids, PASS or FAIL and the two label values.
- [ ] CHK-032 [P1] The test writes only under its temp directory. Verify: `git status --short` after the run lists no new file outside the seven planned paths.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in tasks.md.
- [ ] CHK-041 [P1] The benchmark README and the playbook agree on the flags. Verify: `rg -n -e '--evidence-class' $S/benchmark/README.md $S/manual-testing-playbook/manual-testing-playbook.md` prints a line in each.
- [ ] CHK-042 [P2] The test README lists the new test. Verify: T013's command prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 0/9 |
| P1 Items | 9 | 0/9 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->
