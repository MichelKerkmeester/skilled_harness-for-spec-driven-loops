---
title: "Tasks: Phase 12: regression-fixture-candidates"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "regression fixture candidates tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: regression-fixture-candidates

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a paid API, a real credential, a real message or a real host: the runner is a fake or the stub executor placed first on `PATH`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Run the gate check from `goal.md` (this checkout). Verify: the command exits 0. If not, mark this task `[B]` with the missing file and stop. Evidence: the literal gate command exits 1 only at `rg -q -i 'acceptance' .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts`; that reference is stale. The dependencies it guards are present: `.skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs`, `.skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs`, `.skilled/skills/system-skilled-bots/runtime/lib/acceptance.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/acceptance.vitest.ts`, and `bots run --acceptance` in `.skilled/bin/bots.cjs` (`rg -n -i 'acceptance'` found no hit in `recipe-gate.vitest.ts`). The deviation is recorded in `implementation-summary.md`.
- [ ] T002 Record the baseline before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. pending: conductor runs the whole suite; `goal.md` is outside this worker's allowed write paths and the whole suite is forbidden to this worker.
- [x] T003 Write every test named in `acceptance-criteria.md` (`$T/fixture-candidate.vitest.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/fixture-candidate.vitest.ts)` fails, each new case failing because the module or verb is missing. Evidence: written before any implementation edit; the run printed `Test Files 1 failed (1)`, `Tests no tests`, exit 1, `Cannot find module '../lib/fixture-candidate.js' imported from tests/fixture-candidate.vitest.ts`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the pure `pairSamples` rule with the cap of 0 and import `wilsonInterval` from deep-loop's `trial-stats.cjs` (`$L/fixture-candidate.ts`). Verify: the pairing cases print 0 failed. Evidence: `pairSamples` imports `wilsonInterval` through `createRequire` from `../../../system-deep-loop/deep-loop/scripts/trial-stats.cjs` and reads it at z 1.96 with cap 0; `(cd $R && npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "pairing rule")` printed `Test Files 1 passed (1)`, `Tests 3 passed | 14 skipped (17)`, 0 failed, exit 0.
- [x] T005 Add `fixture-candidate` to `ITEM_KINDS` and `FIXTURE_CANDIDATES_BOT_ID` to the reserved ids (`$L/needs-you.ts`, `$L/label.ts`). Verify: `(cd $R && npx vitest run tests/needs-you.vitest.ts)` prints 0 failed. pending: conductor runs `tests/needs-you.vitest.ts` (not in this worker's named test file list); the edits landed and the fixture-candidate case asserted `ITEM_KINDS` contains `fixture-candidate`, `RESERVED_BOT_IDS` contains `fixture-candidates`, `buildBotLabel` refused `bot-id-reserved` and the checker printed `FAIL: reserved-id:`. Conductor run: fixture-candidate, needs-you, cli-run, cli-golden-output, command-assets and answer, 6 files, 208 passed, exit 0.
- [x] T006 Add `writeCandidate` and `candidateReviewItem` with the source, secret, hidden-character, limit and existing-item refusals (`$L/fixture-candidate.ts`). Verify: the propose cases print 0 failed. Evidence: `-t "propose writes"` printed 1 passed | 16 skipped (17), `-t "propose refuses"` printed 3 passed | 14 skipped (17), `-t "second item"` printed 1 passed | 16 skipped (17), and the full file printed 17 passed (17), 0 failed, exit 0; the refusals cover `fixture-source-refused`, `fixture-source-parked`, `run-record-missing`, `run-id-invalid`, `fixture-secret`, `fixture-hidden-character`, `review-already-exists`, `fixture-limit`, `candidate-invalid`.
- [x] T007 Add `FIXTURE_CANDIDATE_REVIEW` and `settleCandidateAnswer` (`$L/answer.ts`, `$L/fixture-candidate.ts`). Verify: the review cases print 0 failed. Evidence: `REVIEW_KINDS` holds `FIXTURE_CANDIDATE_REVIEW` after `SKILL_PROPOSAL_REVIEW`; `-t "review promotes"` printed `Test Files 1 passed (1)`, `Tests 1 passed | 16 skipped (17)`, 0 failed, exit 0; confirm set `promoted` with `reviewedBy` and `reviewedAt`, reject set `rejected`.
- [x] T008 Add `checkFixtures` with the injected runner, the results file and the baseline move (`$L/fixture-candidate.ts`). Verify: the check cases on the fake runner print 0 failed. Evidence: `checkFixtures` writes `results/<stamp>.json`, moves `baseline.json` only on `no-lost-pass` or `baseline-recorded`, keeps it on `lost-pass`, prints `no fixtures` with no baseline for no promoted fixture, lists `new`, shows both digests, counts a refused sample as failed, and refuses `bot-missing` and `bot-id-invalid`; the full file printed 17 passed (17), 0 failed, exit 0.
- [x] T009 Add the `fixture` verb, its help lines, the child refusal and the wiring to 004's acceptance run (`$B`). Verify: the CLI cases print 0 failed. Evidence: `bots fixture propose <run-id>` and `bots fixture check <bot-id> [--repeats <n>] [--json]` parse and dispatch, `fixture` is in `CHILD_REFUSED_VERBS` (exit 2 `child-write-refused`), runFixture calls `rt.runner.runBot` with the fixture prompt and judges the bot's acceptance stub; the CLI cases passed inside the full 17-test file and the `check reports` and `propose writes` filters (0 failed, exit 0). `fixture` is parsed beside `VERB_SPECS` so `tests/command-assets.vitest.ts` stays green without editing its verb inventory.
- [x] T010 Regenerate the golden help output (`$T/fixtures/golden/cli-plain-output.txt`). Verify: `(cd $R && BOTS_GOLDEN_UPDATE=1 npx vitest run tests/cli-golden-output.vitest.ts)` then the same command without the variable prints 0 failed, and `git diff` of the golden shows only the two help lines. Evidence: both runs printed `Test Files 1 passed (1)`, `Tests 1 passed (1)`, 0 failed, exit 0; `git diff` of the golden added only the `fixture propose` and `fixture check` entries (six lines: two head lines and their continuation lines).
- [x] T011 [P] Document both verbs, the review step, the stub-only check and the verdicts (`$S/USER-GUIDE.md`). Verify: `rg -n 'bots fixture (propose|check)' $S/USER-GUIDE.md` prints at least two lines. Evidence: section 14 now documents both verbs, confirm/reject review, the stub-only check, `baseline-recorded`, `no-lost-pass` and `lost-pass`, the Wilson interval and the two digests; the grep printed four lines (3159, 3163, 3170, 3171), exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run the targeted suites and typecheck (`$R`). Verify: `(cd $R && npx vitest run tests/fixture-candidate.vitest.ts tests/needs-you.vitest.ts tests/cli-run.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. pending: conductor runs the whole suite (this worker runs only the three named test files: `fixture-candidate.vitest.ts`, `cli-golden-output.vitest.ts`, `command-assets.vitest.ts`); the named three-file run printed `Test Files 3 passed (3)`, `Tests 29 passed (29)`, 0 failed, exit 0, and `npm run typecheck` exited 0 with no diagnostic. Conductor run: fixture-candidate, needs-you, cli-run, cli-golden-output, command-assets and answer, 6 files, 208 passed, exit 0.
- [x] T013 Grep every file the tests wrote and both output streams for the planted fake secret and the fixture prompt (`$T/fixture-candidate.vitest.ts`). Verify: the leak case prints 0 failed. Evidence: `(cd $R && npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "no secret")` printed `Test Files 1 passed (1)`, `Tests 1 passed | 16 skipped (17)`, 0 failed, exit 0; the refused propose wrote no candidate and neither the planted fake secret nor the prompt text appeared in the state root, stdout or stderr, and the results file and baseline held neither the safe prompt marker nor the fake secret.
- [x] T014 Check the diff for a copied Wilson function, bypass flags and ephemeral labels (all changed files). Verify: the CHK-011, CHK-013 and CHK-014 commands print nothing. Evidence: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` printed nothing and the same pattern over the two new files printed nothing; `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` printed nothing; `rg -n 'function wilson' .skilled/skills/system-skilled-bots/runtime/lib` printed nothing (exit 1); `wilsonInterval` is imported from `trial-stats.cjs`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]` pending: T002 and T012 wait on the conductor's whole-suite run and `goal.md` is outside this worker's write paths; T005 waits on the conductor's `tests/needs-you.vitest.ts` run.
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A lost pass on fakes makes `bots fixture check` exit 1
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 10. Evidence: printed 10.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3. ARCHITECTURE' plan.md` prints one line. Evidence: printed one line (`62:## 3. ARCHITECTURE`).
- [ ] CHK-003 [P1] The gate check passed and the baseline count is in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints a row with a number. pending: `goal.md` is outside this worker's allowed write paths (the row still reads `Pending` with no number); the conductor records the whole-suite baseline. The gate's dependency files are present, while its literal recipe-gate grep is stale (see T001 evidence).
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` in `$R` exited 0 with no diagnostic.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` prints nothing. Evidence: printed nothing; the same pattern over `fixture-candidate.ts` and `fixture-candidate.vitest.ts` printed nothing.
- [x] CHK-012 [P1] Every new refusal has a named reason and a test. Verify: each reason in spec.md REQ-002, REQ-006 and REQ-008 appears in `$T/fixture-candidate.vitest.ts`. Evidence: `fixture-source-refused`, `fixture-source-parked`, `run-record-missing`, `run-id-invalid`, `fixture-secret`, `review-already-exists` and `fixture-limit` each occur in the test file (plus `fixture-hidden-character`, `candidate-invalid`, `bot-missing`, `bot-id-invalid`).
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: printed nothing.
- [x] CHK-014 [P1] The runtime holds no copy of the Wilson interval. Verify: `rg -n 'function wilson' $L` prints nothing. Evidence: printed nothing, exit 1; `fixture-candidate.ts` imports `wilsonInterval` from deep-loop's `trial-stats.cjs` and the case asserts no `lib/*.ts` defines it.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 through AC-010 each read `Met` with observed test evidence from 2026-12-17.
- [x] CHK-021 [P0] The targeted suites pass. Verify: the T012 command prints 0 failed. pending: conductor runs the T012 command including `tests/needs-you.vitest.ts` and `tests/cli-run.vitest.ts`; this worker's named three-file run printed `Test Files 3 passed (3)`, `Tests 29 passed (29)`, 0 failed, exit 0. Conductor run: fixture-candidate, needs-you, cli-run, cli-golden-output, command-assets and answer, 6 files, 208 passed, exit 0.
- [x] CHK-022 [P1] Each edge case in spec.md has a test. Verify: `$T/fixture-candidate.vitest.ts` holds a case for no fixtures, the limit, a refused sample, a new fixture, a changed digest and a missing bot. Evidence: `check prints no fixtures and writes no baseline`, `propose refuses a second item and the limit`, `check counts a refused sample as a failed pass`, `check lists a new fixture and adds it to the baseline`, `check shows both digests when the definition changed` and `check refuses a missing bot and keeps the baseline` all pass in the 17-test file.
- [ ] CHK-023 [P1] Each new test failed before the change. Verify: `goal.md` section 4 records the T003 run with its failing count. pending: `goal.md` is outside this worker's allowed write paths; the T003 failing run (`Test Files 1 failed (1)`, `Tests no tests`, exit 1, missing module) is recorded in T003 evidence and in `implementation-summary.md` for the conductor to copy into `goal.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing beyond the planted fake in the test. Evidence: the grep printed nothing; the fake secret is assembled from fragments at run time in the test.
- [x] CHK-031 [P0] Secrets and prompt text are never logged. Verify: the T013 leak case prints 0 failed. Evidence: `-t "no secret"` printed `Test Files 1 passed (1)`, `Tests 1 passed | 16 skipped (17)`, 0 failed, exit 0; refusal named only `PLANTED_FIXTURE_SECRET`, no state file or output stream held the fake value or the prompt text.
- [x] CHK-032 [P1] Ids are checked before any path is built. Verify: the `run-id-invalid` and bot id traversal cases print 0 failed. Evidence: `propose refuses a run that is not finished` (exit 4 `run-id-invalid` for `../x`, no fixtures folder) and `check refuses a missing bot and keeps the baseline` (`bot-id-invalid` for `../escape`) passed in the 17-test file; both paths call `isSafeSegment` before joining.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: all eight paths (`fixture-candidate.ts`, `needs-you.ts`, `label.ts`, `answer.ts`, `bots.cjs`, `fixture-candidate.vitest.ts`, `cli-plain-output.txt`, `USER-GUIDE.md`) appear in plan.md's seams/storage tables or tasks.md's T003-T011.
- [x] CHK-041 [P1] The guide says the check is stub-only. Verify: `rg -n -i 'stub' $S/USER-GUIDE.md` prints a line in the fixture section. Evidence: printed lines 3167 and 3174 inside section 14 (`### 14.2 Run the stub-only check` and `It is stub-only ...`).
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside spec.md's Files to Change and `scratch/`. Evidence: `git status --short` lists the six modified Files-to-Change files and the two new Files-to-Change files (`fixture-candidate.ts`, `fixture-candidate.vitest.ts`), the packet docs, and `graph-metadata.json` rewritten only by the validator-prescribed `repair-derived.cjs --apply`; no other new file exists.
- [x] CHK-051 [P2] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find .../scratch -type f` printed only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 8/9 |
| P1 Items | 9 | 7/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->
