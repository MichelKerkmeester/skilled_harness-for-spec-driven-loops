---
title: "Tasks: Phase 1: pr-pushed-status-line"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "pr pushed status line tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: pr-pushed-status-line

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a real GitHub, a real credential, a real remote or sends a real message: the evidence is hand-built, the remote is a bare local repository and the GitHub API is the existing loopback fake in `pull-request.vitest.ts`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline before any edit (`$T`). Verify: `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [x] T002 Change the pinned expectation at the 422 case to `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed`, and add a table case over every state by `pushed`, with a null and an empty detail on a pushed failure (`$T/pull-request.vitest.ts`). Verify: on HEAD's code both cases fail, and the failure is written in `goal.md` section 4.
- [x] T003 [P] Add a run message case: `deliveryMessage` on a record holding pushed, failed evidence has the new line in its body (`$T/pull-request.vitest.ts`). Verify: on HEAD's code it fails on the missing ` (branch pushed)`.
- [x] T004 [P] Add run detail cases: `runDetail` with and without evidence, and `formatRunDetail` placing the `pr` line after the delivery lines (`$T/run-history.vitest.ts`). Verify: on HEAD's code they fail on the missing `pullRequest` and `pullRequestLine` keys.
- [x] T005 [P] Add a `bots runs show` case on a record rewritten with `writeRunRecord` to hold pushed, failed evidence, plain and `--json` (`$T/cli-logic.vitest.ts`). Verify: on HEAD's code it fails on the missing line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T006 Insert ` (branch pushed)` after `pr-<state>` when `pushed` is true and the state is `failed`, `refused` or `skipped`, and name the new form in the doc comment (`$L/run-record.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts)` prints 0 failed.
- [x] T007 Add `pullRequest: PullRequestEvidence | null` and `pullRequestLine: string | null` to `RunDetail`, fill them in `runDetail` and print the line in `formatRunDetail` after the delivery lines (`$L/run-history.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/run-history.vitest.ts tests/cli-logic.vitest.ts)` prints 0 failed.
- [x] T008 [P] Update the `pr-api-failed` row of the pull request table and add the `pr` line and the two JSON keys to the `bots runs show` paragraph (`$S/USER-GUIDE.md`). Verify: `rg -c "pr-failed \(branch pushed\)" $S/USER-GUIDE.md` prints at least 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Rerun the four targeted files (`$T`). Verify: the T001 command prints 0 failed, with the passed count above the baseline by the number of new cases. Evidence: `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts tests/cli-golden-output.vitest.ts)` printed `Test Files 4 passed (4)`, `Tests 70 passed (70)`, exit 0. The baseline was `Tests 51 passed (51)`, and the 19 new cases are 16 in `pull-request.vitest.ts`, 2 in `run-history.vitest.ts` and 1 in `cli-logic.vitest.ts`.
- [x] T010 Confirm the golden output did not move (`$T/cli-golden-output.vitest.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` prints 0 failed with `BOTS_GOLDEN_UPDATE` unset, and `git diff --stat $T/fixtures/golden` prints nothing. Evidence: printed `Test Files 1 passed (1)`, `Tests 1 passed (1)`, exit 0, with `BOTS_GOLDEN_UPDATE` unset, and the `git diff --stat` printed nothing (exit 0).
- [x] T011 Typecheck (`$R`). Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` printed no `tsc` diagnostic, exit 0.
- [x] T012 Check the diff for labels and secrets (all changed files). Verify: the CHK-012 and CHK-030 commands print nothing. Evidence: both `rg` invocations printed nothing and exited 1, which is a clean no-match.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A test pins `pr-failed (branch pushed)`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 6. [EVIDENCE: printed 6, exit 0]
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3. ARCHITECTURE' plan.md` prints one line. [EVIDENCE: printed `plan.md:50`, one line, exit 0]
- [x] CHK-003 [P1] The baseline count is in `goal.md` section 4 and each new case failed on HEAD first. Verify: `rg -n 'Baseline|fails on HEAD' goal.md` prints at least two lines. [EVIDENCE: printed the `Baseline` row at `goal.md:77` and the failing-cases row at `:78`, exit 0]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. [EVIDENCE: exit 0 with no `tsc` diagnostic]
- [x] CHK-011 [P0] The words live in one place. Verify: `rg -n "branch pushed" $L` prints only lines in `run-record.ts`. [EVIDENCE: printed `run-record.ts:277` and `run-record.ts:285` and no other file]
- [x] CHK-012 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 -- $L | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` prints nothing. [EVIDENCE: printed nothing, exit 1]
- [x] CHK-013 [P1] `delivery.ts` and `bots.cjs` are unchanged. Verify: `git diff --stat -- $L/delivery.ts .skilled/bin/bots.cjs` prints nothing. [EVIDENCE: printed nothing, exit 0]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. [EVIDENCE: AC-001 to AC-006 each read `Met`, and `check-completion.sh` printed `✓ Acceptance criteria` with 0 unmet]
- [x] CHK-021 [P0] The targeted files pass. Verify: the T001 command prints 0 failed. [EVIDENCE: `Test Files 4 passed (4)`, `Tests 70 passed (70)`, 0 failed, exit 0]
- [x] CHK-022 [P1] The three edge cases in spec.md each have a case. Verify: the table case holds a null detail, an empty detail and a `push-failed` row with `pushed: false`, and the run detail case holds a record with no evidence. [EVIDENCE: `pull-request.vitest.ts:197` null detail, `:198` empty detail, `:199` the `push-failed` row with `pushed: false`, and `run-history.vitest.ts:205` the record that declares no pull request step]
- [x] CHK-023 [P1] No test reaches a real service. Verify: `git diff -U0 -- $T | rg -n 'api\.github\.com|https://github\.com/[^a]'` prints nothing new outside the fake's base URL. [EVIDENCE: printed nothing, exit 1]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The finding class is `cross-consumer`: one formatter, two readers. Verify: plan.md's affected surfaces table lists the formatter, the run message and the run detail. [EVIDENCE: `plan.md` section `FIX ADDENDUM: AFFECTED SURFACES` at `:68` lists `pullRequestLine` at `:73`, `deliveryMessage` at `:75` and `runDetail` and `formatRunDetail` at `:76`]
- [x] CHK-FIX-002 [P0] Same-class producer inventory: one formatter. Verify: `rg -n 'pr-\$\{' $L` prints only `run-record.ts`. [EVIDENCE: printed `run-record.ts:285` and no other file]
- [x] CHK-FIX-003 [P0] Consumer inventory done. Verify: `rg -n "pullRequestLine" .skilled --glob '*.ts' --glob '*.cjs'` lists only `run-record.ts`, `delivery.ts`, `run-history.ts` and tests. [EVIDENCE: the only source files it listed are `delivery.ts`, `run-record.ts` and `run-history.ts`, and the rest are the three test files]
- [x] CHK-FIX-004 [P1] Matrix axes listed: six states by two `pushed` values, plus null and empty detail. Verify: the table case has at least 14 rows. [EVIDENCE: the row count printed 15]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. [EVIDENCE: printed nothing, exit 1]
- [x] CHK-031 [P0] The new line and keys carry only record fields. Verify: code review of the diff shows `pullRequest` copied from `record.evidence.pullRequest` and no token, header or push URL read. [EVIDENCE: `run-history.ts:167` reads `record.evidence.pullRequest`, and a scan of the added library lines for token, header or remote access found only the word `remote` in the `pullRequestLine` doc comment]
- [x] CHK-032 [P1] N/A for auth: the change reads a record the operator already owns and adds no access path. [EVIDENCE: N/A by reading: the diff adds no read, call or credential path]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in this file. [EVIDENCE: all six basenames appear in this file, `run-record.ts`, `run-history.ts`, `pull-request.vitest.ts`, `run-history.vitest.ts`, `cli-logic.vitest.ts` and `USER-GUIDE.md`]
- [x] CHK-041 [P1] The USER-GUIDE row reads the new form. Verify: `rg -n "pr-failed \(branch pushed\): pr-api-failed" $S/USER-GUIDE.md` prints one line. [EVIDENCE: printed `USER-GUIDE.md:2837`, one line, exit 0]
- [x] CHK-042 [P2] The `pullRequestLine` doc comment names the new form. Verify: `rg -n "branch pushed" $L/run-record.ts` prints the comment line. [EVIDENCE: printed the doc comment at `run-record.ts:277` and the format line at `:285`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the named paths and `scratch/`. [EVIDENCE: it listed the eight modified files and no added file]
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. [EVIDENCE: printed only `scratch/.gitkeep`]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

---
