---
title: "Tasks: Phase 7: withdrawn-and-success-line"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "withdrawn and success line tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: withdrawn-and-success-line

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `C` is `$R/bots-tui`, the terminal screen crate. `K` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R` and a `cargo` command from `$C`. No task calls a paid API, uses a real credential, sends a real message or reaches a real host: every checkout is a temp folder, and every executor is a stub placed first on `PATH`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm 020/014 is merged into the base (`.`). Verify: `git log --oneline --grep 'fold expired questions on the screen' | head -1` prints one commit, and `rg -n 'PageItem::Expired' $C/src/state/timeline.rs` prints at least one line.
- [x] T002 Record the baselines before any edit (`$R`, `$C`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, `npm --prefix $R run typecheck` exits 0, `(cd $C && cargo test --locked)` prints no FAILED line, and the passed counts are written in `goal.md` section 4 as `Baseline`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the failing cases for the approval key and the record stamp (`$T/approval.vitest.ts`, `$T/status-index.vitest.ts`). Verify: on the unchanged code `(cd $R && npx vitest run tests/approval.vitest.ts tests/status-index.vitest.ts -t 'approval key')` prints the new cases failed, and the lines are logged in `goal.md`.
- [x] T004 Add `approvalKeyOf` and stamp `identity.approvalKey` after the approval step, into the summary too (`$L/approval.ts`, `$L/run-record.ts`, `$L/runner.ts`, `$L/status-index.ts`). Verify: the T003 command prints 0 failed.
- [x] T005 Write, then make pass, the success line in status text and JSON, exporting the activity grouping (`$T/status.vitest.ts`, `$L/status.ts`, `$L/activity.ts`). Verify: `(cd $R && npx vitest run tests/status.vitest.ts -t 'since approval')` failed first, then prints 0 failed.
- [x] T006 Write, then make pass, the success line on `runs show` (`$T/run-history.vitest.ts`, `$L/run-history.ts`, `$B`). Verify: `(cd $R && npx vitest run tests/run-history.vitest.ts -t 'since approval')` failed first, then prints 0 failed.
- [x] T007 Write, then make pass, `withdrawnCause` and the listing derivation for the three causes, the order, the fallbacks and the kinds (`$T/needs-you.vitest.ts`, `$L/needs-you.ts`). Verify: `(cd $R && npx vitest run tests/needs-you.vitest.ts -t withdrawn)` failed first, then prints 0 failed.
- [x] T008 Write, then make pass, the holds and the board skipping a withdrawn item (`$T/needs-you.vitest.ts`, `$T/board.vitest.ts`, `$L/needs-you.ts`). Verify: `(cd $R && npx vitest run tests/needs-you.vitest.ts tests/board.vitest.ts -t withdrawn)` failed first, then prints 0 failed.
- [x] T009 Write, then make pass, the `item-withdrawn` answer refusal (`$T/answer.vitest.ts`, `$L/answer.ts`, `$B`). Verify: `(cd $R && npx vitest run tests/answer.vitest.ts -t withdrawn)` failed first, then prints 0 failed.
- [x] T010 Write, then make pass, the `item-withdrawn` resume refusal and its quarantine (`$T/resume.vitest.ts`, `$L/runner.ts`, `$L/run-context.ts`). Verify: `(cd $R && npx vitest run tests/resume.vitest.ts -t withdrawn)` failed first, then prints 0 failed.
- [x] T011 Write, then make pass, withdrawn in the status item rows and the inbox and show JSON (`$T/status.vitest.ts`, `$T/cli-logic.vitest.ts`, `$L/status.ts`, `$B`). Verify: `(cd $R && npx vitest run tests/status.vitest.ts tests/cli-logic.vitest.ts -t withdrawn)` failed first, then prints 0 failed.
- [x] T012 Write, then make pass, the screen's parse, fold, group line and palette description (`$C/src/model.rs`, `$C/src/state/timeline.rs`, `$C/src/components/timeline_event.rs`, `$C/src/state/palette.rs`, `$C/tests/panes/timeline.rs`, `$C/tests/fixtures/payloads/`). Verify: `(cd $C && cargo test --locked withdrawn)` failed first, then prints no FAILED line.
- [x] T013 Write, then make pass, the withdrawn card and its refusal (`$C/src/layout/overlay.rs`, `$C/src/update/overlay.rs`, `$C/tests/answer_flow/card.rs`). Verify: `(cd $C && cargo test --locked --test answer_flow withdrawn)` failed first, then prints no FAILED line.
- [x] T014 Write, then make pass, the run-detail sheet's success line row (`$C/src/model.rs`, `$C/src/state/health.rs`, `$C/tests/panes/timeline.rs`, `$C/tests/fixtures/payloads/run-show.json`). Verify: `(cd $C && cargo test --locked --test panes since_approval)` failed first, then prints no FAILED line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T015 Add the three-size frames for the fold, the card and the sheet, review each by eye, then re-record (`$C/tests/golden.rs`, `$C/tests/golden/`). Verify: `(cd $C && cargo test --locked --test golden withdrawn)` prints no FAILED line, and the reviewed frame names are listed in `goal.md`.
- [x] T016 Copy the capture harness into `scratch/capture/`, retake the affected terminal-screen pictures headless and bump the index and contact sheet (`$K/assets/screenshots/terminal-screen/`). Verify: `bash scratch/capture/capture.sh --set desktop --no-window` and `--set phone --no-window` each exit 0, and `git status --short $K/assets/screenshots` lists only the retaken shots, the index and the sheet.
- [x] T017 Document the withdrawn state, its causes and the success line (`$K/USER-GUIDE.md`, `$C/design/DESIGN.md`). Verify: `rg -n 'withdrawn' $K/USER-GUIDE.md $C/design/DESIGN.md` prints at least one line in each, and `rg -n 'since approval' $K/USER-GUIDE.md` prints one line.
- [x] T018 Run the whole gates (`$R`, `$C`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, `npm --prefix $R run typecheck` exits 0, `(cd $C && cargo test --locked)` prints no FAILED line, and `cargo clippy --locked --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0. Crate suite in UTC 2026-12-21: 1,258 passed, 0 failed, 1 ignored, `cargo fmt --check` and clippy with `--all-targets -D warnings` exit 0.
- [x] T019 Check the whole diff for ephemeral labels and leaked text (all changed files). Verify: the CHK-011 and CHK-030 commands in this file print nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T018 read `[x]`.
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] A removed bot's open question reads `withdrawn` in `bots status`, the inbox JSON and on the screen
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 12.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] 020/014 is merged and the baselines are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types, lint and format pass. Verify: `npm --prefix $R run typecheck` exits 0, and in `$C` `cargo clippy --locked --all-targets -- -D warnings` and `cargo fmt --check` exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0)'` prints nothing.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: `rg -n "item-withdrawn" $T $C/tests` prints at least one answer case, one resume case and one card case.
- [x] CHK-013 [P1] Each new text part is appended after every existing part. Verify: the status text case asserts the existing parts keep their positions and prints 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] Each new case failed on the code before the change. Verify: `goal.md` section 4 holds one failing line per acceptance row, captured before the matching fix.
- [x] CHK-022 [P1] The seven edge cases in spec.md each have a test. Verify: the new vitest cases cover the empty window, the missing key, the missing checkout root, the precedence, the kinds, the reversal and the manual re-approval, and print 0 failed.
- [x] CHK-023 [P1] No test uses a paid API, a real credential, a real message or a real host. Verify: `git diff --name-only | xargs rg -n -e 'api.anthropic.com' -e 'api.openai.com' -e 'api.github.com'` prints nothing in a changed test.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies. The consumer inventory for the changed state word and record field is plan.md's Affected Surfaces table.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret, question text, answer text or prompt reaches a new field or line. Verify: `git diff -U0 -- $L $B | rg -n '^\+.*(question|prompt|answer\.text|secret)'` prints only lines that read a field without printing it, each named in `goal.md`.
- [x] CHK-031 [P0] Withdrawal only removes answerability. Verify: the precedence and reversal cases print 0 failed.
- [x] CHK-032 [P1] The approval key prints nowhere a person reads. Verify: `(cd $R && npx vitest run tests/status.vitest.ts -t 'since approval')` asserts the text and JSON hold `approvedAt` and no `approvalKey`, and prints 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'withdrawn' $K/USER-GUIDE.md` prints at least one line.
- [x] CHK-042 [P2] DESIGN.md names the folded group's two counts. Verify: `rg -n 'withdrawn' $C/design/DESIGN.md` prints at least one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or the copied harness the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->
