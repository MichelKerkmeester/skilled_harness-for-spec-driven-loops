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

- [ ] T001 Read the six steps and the cases of the plan (`../006-plan-message-to-running-bot/plan-steering.md`). Verify: every case one through thirteen stands in the work order.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Add the keep input open flag and the input ready callback (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). Verify: `rg -n 'keepInputOpen|inputReady' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` prints the flag and the callback.
- [ ] T003 Add the Pi RPC argument transform and the pure line helpers (`runtime/lib/run-steps.ts`). Verify: `rg -n 'mode.*rpc|steerCommand|settled' runtime/lib/run-steps.ts` prints the transform and the helpers.
- [ ] T004 Add the steer file and selection helper and offset reader and acknowledgment writer (`runtime/lib/run-control.ts`). Verify: `rg -n 'steer' runtime/lib/run-control.ts` prints the request file beside the stop section.
- [ ] T005 Add the Pi transform and the stdout watcher and delivered ids (`runtime/lib/dispatch.ts`). Verify: `rg -n 'steerReady|delivered' runtime/lib/dispatch.ts` prints the callback and the outcome field.
- [ ] T006 Poll steer lines before the early return and pass the holder and enqueue fallbacks (`runtime/lib/runner.ts`). Verify: `rg -n 'steer' runtime/lib/runner.ts` prints the poll beside the stop read.
- [ ] T007 Add the final steer poll at run end and the prepared block on the fallback prompt (`runtime/lib/runner.ts`, `runtime/lib/request-drain.ts`). Verify: `rg -n 'message read before the end|prepared block' runtime/lib/runner.ts runtime/lib/request-drain.ts` prints the last read and the block carry.
- [ ] T008 Add the steer verb and both usage lines and the child refusal record (`.skilled/bin/bots.cjs`). Verify: `rg -n 'steer' .skilled/bin/bots.cjs` prints the verb spec and the child refusal record and usage lines.
- [ ] T009 Record `steer` in the CLI-only list (`runtime/tests/command-assets.vitest.ts`). Verify: `rg -n "'steer'" runtime/tests/command-assets.vitest.ts` prints the CLI-only record.
- [ ] T010 Refresh the golden fixture for the new usage lines (`runtime/tests/cli-golden-output.vitest.ts`). Verify: `rg -n 'steer' runtime/tests/fixtures/golden/cli-plain-output.txt` prints the help line for the verb.
- [ ] T011 Name the steer request in the module map (`runtime/lib/README.md`). Verify: `rg -n 'steer' runtime/lib/README.md` prints the run-control row update.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Run the type check on the merged tree (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npm run typecheck` prints no error.
- [ ] T013 Run the stand-in dispatch cases in the one batch at the end (`.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts`). Verify: `npx vitest run tests/dispatch.vitest.ts -t 'steer|rpc'` prints no failed test.
- [ ] T014 Run the runner and run control and CLI cases in the same batch (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: `npx vitest run tests/runner.vitest.ts tests/run-control.vitest.ts tests/cli-logic.vitest.ts tests/command-assets.vitest.ts` prints no failed test.
- [ ] T015 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A steered Pi message arrives before the next model call and an undelivered one lands in the next run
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

- [ ] CHK-001 [P0] The operator approved the build of this phase on 2026-12-26
- [ ] CHK-002 [P0] The stand-in cases stand before the first code change
- [ ] CHK-003 [P1] The build of phase 008 has landed
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime
- [ ] CHK-011 [P1] Comments say why with no packet or phase or task number
- [ ] CHK-012 [P1] Every refusal has a named reason and a next step
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The one batch run passes with the stand-in program only
- [ ] CHK-022 [P1] The edge cases of `spec.md` have a test
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-025 [P1] The final poll reads a line no tick saw before the run end
- [ ] CHK-026 [P1] The fallback prompt carries the prepared conversation block
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] A steer text with a stored secret is refused in the verb and in the runner
- [ ] CHK-031 [P0] A bot child call meets `child-write-refused` with nothing written
- [ ] CHK-032 [P1] The sandbox provider path registers no holder
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Both usage lines and the module map row name the steer verb
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] No change lands in the fan-out runner file
- [ ] CHK-051 [P1] No temp stand-in folder is left in the tree
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 10 | 0/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
