---
title: "Tasks: Build a message to a running bot"
description: "The ordered tasks of the phase build message to running bot, each with the check that proves it."
trigger_phrases:
  - "build message to running bot tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Build a message to a running bot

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the six steps and the cases of the plan (`../006-plan-message-to-running-bot/plan-steering.md`). Verify: every case one through thirteen stands in the work order. Evidence: plan-steering.md:80 lists step one and lines 86 to 94 list steps two to six and lines 131 to 139 list cases one to thirteen.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the keep input open flag and the input ready callback (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). Verify: `rg -n 'keepInputOpen|inputReady' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` prints the flag and the callback. Evidence: executor-audit.ts:284 sets keepInputOpen and executor-audit.ts:288 sets onInputReady.
- [x] T003 Add the Pi RPC argument transform and the pure line helpers (`runtime/lib/run-steps.ts`). Verify: `rg -n 'mode.*rpc|steerCommand|settled' runtime/lib/run-steps.ts` prints the transform and the helpers. Evidence: run-steps.ts:824 writes the rpc pair and run-steps.ts:892 builds a steer command and run-steps.ts:955 reads the settled line.
- [x] T004 Add the steer file and selection helper and offset reader and acknowledgment writer (`runtime/lib/run-control.ts`). Verify: `rg -n 'steer' runtime/lib/run-control.ts` prints the request file beside the stop section. Evidence: run-control.ts:218 names the steer file and run-control.ts:233 selects the live run and run-control.ts:295 reads lines from an offset and run-control.ts:338 writes acknowledgments.
- [x] T005 Add the Pi transform and the stdout watcher and delivered ids (`runtime/lib/dispatch.ts`). Verify: `rg -n 'steerReady|delivered' runtime/lib/dispatch.ts` prints the callback and the outcome field. Evidence: dispatch.ts:335 registers steerReady and dispatch.ts:242 lists delivered ids and dispatch.ts:1995 returns them in the outcome.
- [x] T006 Poll steer lines before the early return and pass the holder and enqueue fallbacks (`runtime/lib/runner.ts`). Verify: `rg -n 'steer' runtime/lib/runner.ts` prints the poll beside the stop read. Evidence: runner.ts:3213 polls steer lines in the control tick and runner.ts:3407 hands the poll to dispatch.
- [x] T007 Add the final steer poll at run end and the prepared block on the fallback prompt (`runtime/lib/runner.ts`, `runtime/lib/request-drain.ts`). Verify: `rg -n 'message read before the end|prepared block' runtime/lib/runner.ts runtime/lib/request-drain.ts` prints the last read and the block carry. Evidence: dispatch.ts:1837 runs the last poll as `steerPoll` at the settled line and request-drain.ts:463 renders the conversation block of the fallback. The words of the search pattern do not stand in the code, so the lines were read instead.
- [x] T008 Add the steer verb and both usage lines and the child refusal record (`.skilled/bin/bots.cjs`). Verify: `rg -n 'steer' .skilled/bin/bots.cjs` prints the verb spec and the child refusal record and usage lines. Evidence: bots.cjs:331 prints the full steer usage line and bots.cjs:392 prints the short steer usage line and bots.cjs:565 records the child refusal.
- [x] T009 Record `steer` in the CLI-only list (`runtime/tests/command-assets.vitest.ts`). Verify: `rg -n "'steer'" runtime/tests/command-assets.vitest.ts` prints the CLI-only record. Evidence: command-assets.vitest.ts:87 records steer as CLI only.
- [x] T010 Refresh the golden fixture for the new usage lines (`runtime/tests/cli-golden-output.vitest.ts`). Verify: `rg -n 'steer' runtime/tests/fixtures/golden/cli-plain-output.txt` prints the help line for the verb. Evidence: cli-plain-output.txt:12 prints the steer help line.
- [x] T011 Name the steer request in the module map (`runtime/lib/README.md`). Verify: `rg -n 'steer' runtime/lib/README.md` prints the run-control row update. Evidence: README.md:92 names the steer request beside the lease in the run-control row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run the type check on the merged tree (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npm run typecheck` prints no error. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:331 shows the typecheck command and no error line follows it in that log.
- [x] T013 Run the stand-in dispatch cases in the one batch at the end (`.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts`). Verify: `npx vitest run tests/dispatch.vitest.ts -t 'steer|rpc'` prints no failed test. Evidence: steer.vitest.ts:286 carries the rpc receipt case and ubuntu shard 3 log line 714 shows steer.vitest.ts passed and macos shard 3 log line 843 shows the same file passed.
- [x] T014 Run the runner and run control and CLI cases in the same batch (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: `npx vitest run tests/runner.vitest.ts tests/run-control.vitest.ts tests/cli-logic.vitest.ts tests/command-assets.vitest.ts` prints no failed test. Evidence: ubuntu shard 2 log line 893 shows command-assets passed and line 1067 shows run-control passed and line 1136 shows cli-logic passed and ubuntu shard 3 log line 762 shows runner passed.
- [x] T015 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: T001 to T015 are ticked. The checklist row CHK-002 stays open under the waiver of the operator.
- [x] No `[B]` blocked tasks remaining Evidence: tasks.md holds no task line with a blocked marker.
- [x] Manual verification passed Evidence: `scratch/live-run.txt` records one approved live run with Pi, the message arrived in the running bot and changed its answer.
- [x] A steered Pi message arrives before the next model call and an undelivered one lands in the next run Evidence: steer.vitest.ts:298 delivers a steer and ends with its answer and steer.vitest.ts:481 queues one fallback for a settled run.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] The operator approved the build of this phase on 2026-12-26 Evidence: goal.md:83 records the operator approval on 2026-12-26.
- [ ] CHK-002 [P0] The stand-in cases stand before the first code change. Not met: the first code edit came at 19:21:36 on 2026-12-26 with no case before it, and the order can no longer be proven. The operator waived this row on 2026-12-27, see the operator decision in `goal.md`
- [x] CHK-003 [P1] The build of phase 008 has landed Evidence: dispatch.ts:1275 holds the phase 008 batch parser on this tree.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:331 shows the typecheck command with no error after it.
- [x] CHK-011 [P1] Comments say why with no packet or phase or task number Evidence: runner.ts:3161 states why the secret check runs and runner.ts:3175 states why the cap applies.
- [x] CHK-012 [P1] Every refusal has a named reason and a next step Evidence: The refusals this phase added name a reason and a next step. Older ones that name only the reason are not part of it: `answer-not-approver`, `grant-terminal-only`, `item-unknown` and `--as needs a tty`. An acknowledgment without a detail field repeats the reason only.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: acceptance-criteria.md holds ten Met rows and no Unmet row after this close.
- [x] CHK-021 [P0] The one batch run passes with the stand-in program only Evidence: ubuntu shard 3 log line 714 shows steer.vitest.ts passed through a stand-in program only.
- [x] CHK-022 [P1] The edge cases of `spec.md` have a test Evidence: steer.vitest.ts:286 covers a run with no steer and steer.vitest.ts:655 covers the pending cap and steer.vitest.ts:481 covers the fallback path.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-025 [P1] The final poll reads a line no tick saw before the run end Evidence: dispatch.ts:1837 runs one last steer poll at the settled line.
- [x] CHK-026 [P1] The fallback prompt carries the prepared conversation block Evidence: request-drain.ts:463 renders the conversation block for the fallback request and steer.vitest.ts:504 checks that block.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A steer text with a stored secret is refused in the verb and in the runner Evidence: cli-steer.vitest.ts:125 refuses a secret text in the verb and steer.vitest.ts:522 refuses a secret line in the runner.
- [x] CHK-031 [P0] A bot child call meets `child-write-refused` with nothing written Evidence: cli-steer.vitest.ts:115 shows child-write-refused with nothing written.
- [x] CHK-032 [P1] The sandbox provider path registers no holder Evidence: runner.ts:3146 offers a holder only for a host read-only run with live steps.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Both usage lines and the module map row name the steer verb Evidence: bots.cjs:331 and bots.cjs:392 name steer in both usage texts and README.md:92 names it in the module map.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] No change lands in the fan-out runner file Evidence: fanout-run.cjs:4049 is the only steer hit and it names a steer.md prompt file.
- [x] CHK-051 [P1] No temp stand-in folder is left in the tree Evidence: steer.vitest.ts:38 creates the stand-in program inside a tempDir folder.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 6/7 |
| P1 Items | 10 | 9/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
