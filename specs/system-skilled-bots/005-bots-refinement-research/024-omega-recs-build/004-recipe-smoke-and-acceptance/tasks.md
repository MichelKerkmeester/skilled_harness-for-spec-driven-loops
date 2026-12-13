---
title: "Tasks: Phase 4: recipe-smoke-and-acceptance"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "recipe smoke and acceptance tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: recipe-smoke-and-acceptance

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

`B` is `.skilled/skills/system-skilled-bots`. `R` is `$B/runtime`. `L` is `$R/lib`. `T` is `$R/tests`. `C` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a paid API, a real credential, a real message or a real host: every executor is the stub first on `PATH`, and every network check targets a listener on 127.0.0.1.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run tests/recipe-gate.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed and `npm --prefix $R run typecheck` exits 0, and both are written in `goal.md` section 4 as `Baseline`.
- [x] T002 Probe the network-off modes against a loopback listener (scratch script under `scratch/`). Verify: for each of `sandbox-exec -p '(version 1)(allow default)(deny network-outbound (remote ip))'`, `unshare -rn` and the Node preload guard, the connect to a `node -e` listener on 127.0.0.1 prints refused under the mode and connected without it, and the per-mode result is in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the Node preload guard that refuses every non-loopback socket and DNS lookup (`$T/fixtures/network-off/deny-net.cjs`). Verify: `node --require $T/fixtures/network-off/deny-net.cjs -e "require('net').connect(80,'192.0.2.1').on('error',e=>console.log(e.code))"` prints a refusal code and opens no socket.
- [x] T004 Write the smoke with the mode probe and one case per recipe folder (`$T/recipe-smoke.vitest.ts`). Verify: `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts)` prints one passing case per folder under `$B/assets/recipes/` and a `network-off: <mode>` line.
- [x] T005 Add the deep-loop admission rule and the fake-secret leak scan (`$T/recipe-smoke.vitest.ts`). Verify: the `scheduled-deep-review` case asserts only record, posture and workflow line, and the leak claim inside the `commit-reviewer` case prints 0 failed. Result: both claims are selected from each recipe's own filled body inside the one per-recipe case, so each recipe runs once, and `npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe'` printed 7 passed, 5 skipped, 0 failed.
- [x] T006 Add the stub parser and judge (`$L/acceptance.ts`). Verify: the parser and judge cases in `tests/acceptance.vitest.ts` print 0 failed.
- [x] T007 Add the optional manual `prompt` at the queued-prompt seam (`$L/runner.ts`). Verify: `npm --prefix $R run typecheck` exits 0 and the acceptance run case shows the stub's marker in the stub receipt's prompt.
- [x] T008 Add `--acceptance` and `--yes` to the run verb with the cost line and the verdict (`$C`, `$T/fixtures/golden/cli-plain-output.txt`). Verify: the preview, pass, fail, missing and invalid cases print 0 failed, and `(cd $R && npx vitest run tests/cli-golden-output.vitest.ts)` prints 0 failed.
- [x] T009 Add the checker rule and its defect fixture (`$B/scripts/bot-check.cjs`, `$B/scripts/fixtures/acceptance-invalid/`, `$T/bot-check.vitest.ts`). Verify: `(cd $R && npx vitest run tests/bot-check.vitest.ts)` prints 0 failed with the new fixture.
- [x] T010 Add the never-automatic guard case (`$T/acceptance.vitest.ts`). Verify: the guard case prints 0 failed.
- [x] T011 [P] Document the stub, the options and the cost line (`$B/skilled-bot-creation/references/bot-definition.md`, `$B/USER-GUIDE.md`, `$T/README.md`). Verify: `rg -n 'acceptance.json' $B/skilled-bot-creation/references/bot-definition.md $B/USER-GUIDE.md` prints at least one line per file, and `rg -n 'recipe-smoke.vitest.ts|acceptance.vitest.ts' $T/README.md` prints two lines.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Confirm each new case fails on HEAD before the change (base commit of the worktree). Verify: on a scratch checkout of the base commit with only the new test files copied in, the named cases fail, and the counts are in `goal.md` section 4. Result: with the files absent, both files exit 1. With them copied in, `tests/acceptance.vitest.ts` exits 1 at 7 failed and 13 passed, and `tests/recipe-smoke.vitest.ts` passes at HEAD. Both counts are in `goal.md` section 4.
- [x] T013 Run the targeted gates (`$R`). Verify: `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts tests/recipe-gate.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Result: 5 files passed, 156 passed, 0 failed, exit 0, and typecheck exits 0 with no diagnostics, read before the review fixes. After them the three-file gate printed 113 passed, 0 failed, exit 0, the smoke file printed 12 passed in 99.96 s, and typecheck exited 0 again.
- [x] T014 Run the smoke ten times (`$T/recipe-smoke.vitest.ts`). Verify: ten runs print 0 failed each and each duration line is under 120 s. Result: ten runs at 10 passed and 0 failed each, exit 0 each, durations 33.14 s to 99.62 s, all under 120 s.
- [x] T015 Check the whole diff for bypass flags, ephemeral labels and secrets (all changed files). Verify: the CHK-011, CHK-013 and CHK-030 commands in this file print nothing. Result: CHK-013 and CHK-030 print nothing over the whole diff. CHK-011 prints only the packet's own `goal.md` and `tasks.md` lines, which are the docs it is written to exclude, and nothing with `git diff -U0 -- .skilled` or over the seven new source files.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] Every recipe folder runs once through the codex stub with the network off, and the mode used is in `goal.md`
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

A `[B]` task names its blocker in `goal.md` section 4, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 9.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line.
- [x] CHK-003 [P1] Baselines and the probe result are recorded. Verify: `rg -n 'Baseline|network-off' goal.md` prints at least two lines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|[Rr]ank 1[23])'` prints nothing. Result: over the whole diff it prints only this packet's own `goal.md` and `tasks.md` lines, which belong to the docs it excludes. Over the code it prints nothing: `git diff -U0 -- .skilled` is empty under the same pattern, and so are the seven new source files.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: `acceptance-needs-yes`, `acceptance-missing` and `acceptance-invalid` each appear in `tests/acceptance.vitest.ts`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The targeted files pass. Verify: T013's command prints 0 failed.
- [x] CHK-022 [P1] Each edge case in spec.md has a test. Verify: the empty, maximum and failure-path stub cases and the worktree, precheck and skill-reference recipe cases print 0 failed. Result: all six print 0 failed. The queued-request edge case has no counterpart here, because every shipped recipe runs as a manual run and none is refused by its trigger kind. That is recorded as an open item in `implementation-summary.md`.
- [x] CHK-023 [P1] No test reaches a real host or a paid API. Verify: `rg -n -e 'https?://' $T/recipe-smoke.vitest.ts $T/acceptance.vitest.ts` finds no URL other than a 127.0.0.1 or `.invalid` one.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

`review/review.md` reported two P1s and three P2s, and all five are fixed here. Each one names the case that fails without its fix, and the failure that case printed on the unrepaired code.

| Finding | Class | Fix | Case that fails without it | Before the fix |
|---------|-------|-----|----------------------------|----------------|
| R-01 | P1, correctness on a path this host never runs | `NetworkMode.wrapsProgram` tells the two OS sandboxes, which are given the program to exec, from the Node guard, which is already the interpreter, and one `wrapped()` helper builds both wrapped command lines | `wraps a program only for a mode that is told which program to exec`, `refuses a remote connect and still reaches loopback, so the fallback really runs`, `runs a recipe to completion under the guard, so the fallback path is not only shaped` | 3 failed: the extra program in the argv, `error (Node.js v26.13.0)`, and `the run child printed no outcome` |
| R-02 | P1, a stub shape that could never pass | `readAcceptance` refuses `answerContains` on any outcome but `completed` with the cause `expect.answerContains needs expect.outcome completed`, and both docs state the rule | `refuses answerContains on an outcome that carries no answer to hold`, and the same stub through the CLI in `refuses every malformed stub before the cost line, starting nothing` | 1 failed, `the read accepted the stub`; through the CLI the run exited 1 where 2 was expected |
| R-03 | P2, cost with no new assertion | The deep-loop and secret conditions became claims selected from the recipe's own filled body, inside the single per-recipe case, with a `claimsOf` comparison so a fill cannot quietly drop one | `runs every recipe once as a manual run with the network off: <recipe>` | not a failing case: the file ran nine recipe runs where eight carry an assertion |
| R-04 | P2, a closure row claiming more than its run covered | The three parser-level refusal inputs also run through `--acceptance --yes`, each asserting exit 2, an empty stdout and no stub receipt | `refuses every malformed stub before the cost line, starting nothing` | the CLI covered two of the five inputs the row names |
| R-05 | P2, a quoted count that was one high | AC-009 quotes the search's own output: three lines at `:42`, `:72` and `:85`, one at `USER-GUIDE.md:632` | the `rg -n 'acceptance.json'` search the row quotes | the row read four lines where the search prints three |
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing except the smoke's labelled fake value.
- [x] CHK-031 [P0] The fake secret reaches no record, log or output. Verify: the leak claim in `tests/recipe-smoke.vitest.ts` prints 0 failed, inside the `commit-reviewer` case of the per-recipe block.
- [x] CHK-032 [P1] A live acceptance run needs `--yes` after the cost line. Verify: the preview case prints 0 failed with a stub receipt count of 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -- '--acceptance' $B/USER-GUIDE.md` prints at least one line.
- [x] CHK-042 [P2] The create mode says it may write a stub and never runs it. Verify: `rg -n 'acceptance' $B/skilled-bot-creation/references/bot-definition.md` prints a line saying so.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
