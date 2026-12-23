---
title: "Tasks: Phase 4: pi-and-vibe-steps"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "pi and vibe steps tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: pi-and-vibe-steps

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.

Paths start at `.skilled/skills/system-skilled-bots/`. A test named in a task for a source file goes into `runtime/tests/run-steps.vitest.ts`. Every `npx` and `npm` command runs in its `runtime/` folder. A `-t` run passes only when it prints at least one passed test. `tests/run-steps.vitest.ts` is the step test file of phase 003. If T001 finds another name, use that name.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the names phase 003 gave to its reader table, its recorder source, its argument switch and its recorded format (`runtime/lib/run-steps.ts`). Verify: `rg -n "cli-codex|answer-unreadable|live_steps|liveSteps" lib` prints the reader table, the failure and the switch. Result: the table is `STEP_KINDS`, the source is `startStepRecorder`, the argument switch is `withLiveStepArgs` and the format is `outputFormat`.
- [x] T002 Record the baseline of the whole suite (`runtime/tests/`). Verify: `npm test` prints its passed and failed counts, written down before any edit. Result: before the merge 3636 passed, 3 failed and 10 skipped of 3649, counted in the final run of phase 003.
- [x] T003 [P] Record the typecheck baseline (`runtime/tsconfig.json`). Verify: `npm run typecheck` exits 0. Result: exit 0 before the merge.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the `cli-mistral-vibe` reader with a happy test and an edge test where `display.success` is false (`runtime/lib/run-steps.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'vibe reader'` passes and the edge test shows state `failed` and no text of `previousContent`. Result: both `vibe reader` tests pass.
- [x] T005 Make the stub print stream entries when its arguments hold `--output streaming`, and add `STUB:no-answer` for a stream without an assistant message (`runtime/tests/fixtures/stub-executor/vibe-stub.cjs`). Verify: `npx vitest run tests/isolation.vitest.ts` passes. Result: the stub prints a stream when asked and `isolation.vitest.ts` passes.
- [x] T006 Add `--output streaming` for Vibe runs with live steps, with a test that the arguments with the switch off equal those of today (`runtime/lib/dispatch.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'vibe arguments'` passes. Result: the `vibe arguments` test passes.
- [x] T007 Add `readVibeStreamFinalText` and the format `vibe-stream`, and use both in `runAnswerText`. Widen the type in `runtime/lib/run-record.ts` and the `answer-unreadable` rule in `runtime/lib/runner.ts`. Leave `finalAnswerText` as it is. Add tests for a question that parks, a stream with no answer and an old text log (`runtime/lib/dispatch.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'vibe answer'` shows `awaiting-decision`, `answer-unreadable` and the old text unchanged. Result: the `vibe answer` test passes, also for a run that ends without an answer.
- [x] T008 Add a test that an export record with `exit_code` 3 still fails a streaming run (`runtime/tests/run-steps.vitest.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'vibe export'` shows `vibe-run-unfinished`. Result: the `vibe export` test passes.
- [x] T009 Add a test where a stream entry holds an environment secret with a double quote. Phase 003 gives every value its JSON-escaped scan form in `scanForms`, so it should pass at once. When it does not, repair `scanForms` (`runtime/lib/runner.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'vibe secret'` finds neither the raw nor the escaped value in `stdout.log` and `events.jsonl`. Result: the `vibe secret` test passes. `scanForms` needed no change.
- [x] T010 Add the `cli-pi` reader with a happy test and an edge test where a call has no result (`runtime/lib/run-steps.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'pi reader'` passes and the open call ends as `ended`. Result: both `pi reader` tests pass.
- [x] T011 Add `findPiSessionFile`, the Pi tail source with a start offset, the `run` record at start and a `gap` of `unread` when no file was found (`runtime/lib/run-steps-recorder.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'pi lookup'` passes for a matching name, a missing folder and a symbolic link that is refused. Result: the `pi lookup` test passes. A file that shrinks or is replaced ends the reading with one gap.
- [x] T012 Read the Pi start offset before dispatch and give the recorder the Pi source instead of `stdout.log`, with no Pi source in a sandboxed run (`runtime/lib/runner.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'pi session'` passes for a file that appears late, for a resumed run with no old entry and for a missing file with outcome `completed`. Result: the three `pi session` tests pass. A sandboxed run leaves a gap.
- [x] T013 Add the three stall rules of `plan.md` to the control timer (`runtime/lib/runner.ts`). Verify: `npm run typecheck && npx vitest run tests/runner.vitest.ts` exits 0. The stall tests are T017, because the parser still refuses the key here. Result: typecheck and `runner.vitest.ts` pass. A reopened file counts as seen only once it changed. Four `stall` tests stand in `run-steps.vitest.ts` already and take the kind off the list for the test.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 The lead does one paid Pi run on a scratch checkout with its own `stateRoot` and follows it in a second terminal. The prompt asks it to read three files one at a time (`specs/system-skilled-bots/008-live-run-view/004-pi-and-vibe-steps/implementation-summary.md`). Verify: `events.jsonl` of the run holds a `tool` record with an `at` earlier than that of the `end` record, and the file states the three facts of REQ-011. Result: run `20261222T204031Z-b2617fdc` with `gpt-6-luna`. The first `tool` record is at 20:40:45.753 and `end` at 20:40:59.151. The facts stand in `implementation-summary.md`.
- [x] T015 The lead does the same paid run for a read-only Vibe bot (`specs/system-skilled-bots/008-live-run-view/004-pi-and-vibe-steps/implementation-summary.md`). Verify: as T014, and `runs show` prints the final answer. Result: run `20261222T205217Z-6b024f74` with `deepseek-flash`. The first `tool` record is at 20:52:25.385 and `end` at 20:52:34.092. `bots runs show` prints the final answer with the three right counts.
- [x] T016 Lift only the limits that T014 and T015 support: Vibe `stall_minutes` and `max_output_mib`, Pi `stall_minutes`. Give `stuck_repeats` its own set with the three kinds of today (`runtime/lib/definition.ts`). Verify: `npx vitest run tests/definition.vitest.ts -t 'limits'` shows the allowed keys pass and that `max_output_mib` on `cli-pi` and `stuck_repeats` on both are refused. Result: all three limits lifted. The test for the allowed keys failed first with `ok: false`. Both `limits` tests pass.
- [x] T017 Add runner tests: a growing session file keeps a Pi run alive, no session file never stalls it and Vibe with live steps off never stalls. Drop the matching rule of T013 for a limit that stays refused (`runtime/tests/run-steps.vitest.ts`). Verify: `npx vitest run tests/run-steps.vitest.ts -t 'stall'` passes. Result: the four `stall` tests pass with the real sets. The helper that took a kind off the list is gone. No limit stays refused, so no rule of T013 was dropped.
- [x] T018 Change the stall refusal test to what stays refused (`runtime/tests/run-logic-review.vitest.ts`). Verify: `npx vitest run tests/run-logic-review.vitest.ts` passes. Result: the test now refuses `native`. The file passes.
- [x] T019 State the new limits and what `stdout.log` of Vibe now holds (`USER-GUIDE.md`). Verify: `rg -n "stall_minutes|max_output_mib|stuck_repeats" USER-GUIDE.md` shows lines that match `definition.ts`. Result: the lines on the three keys match the three sets in `definition.ts`.
- [x] T020 [P] State which kinds the run control refuses (`ARCHITECTURE.md`). Verify: `rg -n "STALL_UNJUDGED_KINDS" ARCHITECTURE.md` shows a line that matches `definition.ts`. Result: the line names the three sets and their kinds.
- [x] T021 [P] State the new refusals (`skilled-bot-creation/references/bot-definition.md`). Verify: `rg -c "which write nothing until they end" skilled-bot-creation/references/bot-definition.md` prints nothing. Result: `rg` prints nothing.
- [x] T022 [P] State the new refusals (`feature-catalog/runs/run-control-and-recovery.md`). Verify: `rg -c "which write nothing until they end" feature-catalog/runs/run-control-and-recovery.md` prints nothing. Result: `rg` prints nothing.
- [x] T023 [P] Make the external `cli-pi` variant expect `max_output_mib-unsupported` with `max_output_mib: 8` (`manual-testing-playbook/run-control/stall-watchdog-and-progress.md`). Verify: `rg -n "stall_minutes-unsupported.*cli-pi|cli-pi.*stall_minutes-unsupported" manual-testing-playbook/run-control/stall-watchdog-and-progress.md` prints nothing. Result: `rg` prints nothing. The block passes `bash -n` and the parser gives only `max_output_mib-unsupported` for its `cli-pi` bot. The scenario itself was not run.
- [x] T024 [P] Give the summary line of that scenario the same new expectation (`manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -c "bot refused .stall_minutes-unsupported" manual-testing-playbook/manual-testing-playbook.md` prints nothing. Result: `rg` prints nothing.
- [x] T025 Name the step source of Pi and of Vibe where phase 003 described the steps file (`specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md`, path from the repository root). Verify: `rg -n "session file|output streaming" specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` prints both. Result: `rg` prints one line that names both.
- [x] T026 Run the whole gate from the final state (`runtime/`). Verify: `npm test && npm run typecheck` exits 0, with no new failure against T002. Result: The last gate of 2026-12-23, on the tree with main merged in, had the type check at exit 0 and the runtime suite at 6,015 passed, 10 skipped and 0 failed. The start was 3,636 passed and 3 failed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line is left.
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The two paid runs are recorded in `implementation-summary.md`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Shared contract**: See `../shared-contract.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: `spec.md` section 4 lists REQ-001 to REQ-012
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: `plan.md` section 3
- [x] CHK-003 [P1] Phase 003 passes strict validation. Evidence: `validate.sh --strict` on phase 003 prints `RESULT: PASSED`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0. Evidence: exit 0 after the last code change of this phase
- [x] CHK-011 [P0] No new warning on stderr in the suite. Evidence: the logs of the last gate of 2026-12-23 were searched for warnings and hold none of this change.
- [x] CHK-012 [P1] A reader or tail fault writes a `gap` and keeps the run outcome. Evidence: the `pi lookup` and `pi session` tests pass, a missing file gives a `gap` and `completed`
- [x] CHK-013 [P1] No code comment holds a spec path, a phase number or a requirement id. Evidence: `rg` over the changed source and test files finds none
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: every row is Met.
- [x] CHK-021 [P0] The two paid runs are done by the lead. Evidence: the runs of T014 and T015
- [x] CHK-022 [P1] Late file, resumed file and missing file tested. Evidence: the three `pi session` tests pass
- [x] CHK-023 [P1] Unreadable answer and unfinished export tested. Evidence: the `vibe answer` and `vibe export` tests pass
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The secret test of T009 passes. Evidence: the `vibe secret` test passes
- [x] CHK-031 [P0] The Pi session file is opened read-only and a link is refused. Evidence: `O_RDONLY` with `O_NOFOLLOW` in `run-steps-recorder.ts` and the `pi lookup` test
- [x] CHK-032 [P1] No test or live run reads the live bot state root. Evidence: the tests use temp folders and the live runs their own `stateRoot`
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized, and `USER-GUIDE.md`, `ARCHITECTURE.md` and the playbook index were edited by the rule of `../shared-contract.md` section 5. Evidence: T019 to T025, each file read again right before the edit
- [x] CHK-041 [P1] The comment of the changed sets in `definition.ts` says why each kind is refused. Evidence: three sets in `definition.ts`, each with its reason
- [x] CHK-042 [P2] `runtime/tests/README.md` names the new test subjects. Evidence: the `run-steps.vitest.ts` row names Vibe, Pi and the stall bound
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in a `mktemp -d` folder or `scratch/` only. Evidence: `scratch/` holds only `.gitkeep`
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: `scratch/` holds only `.gitkeep`
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---
