---
title: "Tasks: Phase 8: one-command-demo"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "one command demo tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/008-one-command-demo"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-008-one-command-demo"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: one-command-demo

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.

`B` is `.skilled/skills/system-skilled-bots`. `S` is `specs/system-skilled-bots/016-rupert-upgrades-for-skilled/008-one-command-demo`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm no demo verb and no outbox exist today (`.skilled/bin/bots.cjs`, `$B/backend/lib`, `$B/app/src`). Verify: `rg -n "\bdemo\b|outbox" .skilled/bin/bots.cjs "$B/backend/lib" "$B/app/src"` prints no line and exits 1.
- [ ] T002 Confirm the existing seams the demo reuses (`$B/backend/lib/host-tools.ts`, `$B/backend/lib/dispatch.ts`, `$B/backend/lib/runner.ts`, `$B/backend/lib/state-root.ts`, `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`, `.skilled/bin/bots.cjs`). Verify: `rg -n "findOnPath|probeExecutorLogin|runBot|PINNED_STATE_ROOT_ENV|BOTS_UI_BINARY|EXECUTOR_KINDS" "$B/backend/lib/host-tools.ts" "$B/backend/lib/dispatch.ts" "$B/backend/lib/runner.ts" "$B/backend/lib/state-root.ts" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts .skilled/bin/bots.cjs` prints each symbol.
- [ ] T003 Confirm the temp skilled tree pattern of the playbook worlds (`$B/manual-testing-playbook/status-and-inbox/bots-show-timeline.md`). Verify: `rg -n "skilled/\\.skilled|\\.skilled/skills/\\.state" "$B/manual-testing-playbook/status-and-inbox/bots-show-timeline.md"` prints the world lines.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Create the demo module with the temp folder layout, marker file, printed start path and old demo folder listing that deletes none (`$B/backend/lib/demo.ts`). Verify: `rg -n "skilled-bots-demo|demo-world.json|outbox.jsonl" "$B/backend/lib/demo.ts"` prints three lines and `rg -n "old" "$B/backend/lib/demo.ts"` prints the old folder listing line.
- [ ] T005 Add the required program table with an official install page on every program row and the one-list missing check (`$B/backend/lib/demo.ts`). Verify: `rg -n "findOnPath|missing|https://" "$B/backend/lib/demo.ts"` prints the check and page lines.
- [ ] T006 Add the plan consent question before any call and the installed executor selection in runtime order through `probeExecutorLogin`, stopping at the first answer, with `--executor <kind>` and documented login commands (`$B/backend/lib/demo.ts`). Verify: `rg -n "probeExecutorLogin|EXECUTOR_KINDS|executor|yes|login" "$B/backend/lib/demo.ts"` prints the prompt, order, choice and login lines.
- [ ] T007 Write the invented repository, `bots/config.json`, invented files and the invented `BOT.md` with one target per channel and the chosen runtime kind (`$B/backend/lib/demo.ts`). Verify: `rg -n "BOT\\.md|targets|identity|stateRoot" "$B/backend/lib/demo.ts"` prints the world writer lines.
- [ ] T008 Add the outbox sender map for every delivery channel, with the outbox path as each delivery entry's evidence and run one bot through `runBot` with the temp state root and temp skilled tree (`$B/backend/lib/demo.ts`). Verify: `rg -n "runBot|senders|outbox" "$B/backend/lib/demo.ts"` prints the run call, sender and evidence lines.
- [ ] T009 Add the guarded cleanup for normal exit, failed login and SIGINT or SIGTERM (`$B/backend/lib/demo.ts`). Verify: `rg -n "rmSync|SIGINT|SIGTERM|demo-world" "$B/backend/lib/demo.ts"` prints the cleanup lines.
- [ ] T010 Let a caller-supplied sender stand in for a chat channel before the queue branch in `deliverRecord` (`$B/backend/lib/delivery.ts`). Verify: `rg -n "input.senders|isChatChannel" "$B/backend/lib/delivery.ts"` shows the sender check inside the chat path.
- [ ] T011 Add the `demo` verb to the CLI with parse, help row, `--executor <kind>`, child refusal and dispatch before the runtime loads (`.skilled/bin/bots.cjs`). Verify: `node .skilled/bin/bots.cjs help all | rg -n "^  demo"` prints the demo row and `node .skilled/bin/bots.cjs help all | rg -n "\\-\\-executor <kind>"` prints the option line.
- [ ] T012 Add the demo test suite covering world layout, sentinel real state root, one-list missing programs, an official install page on every program row, declined yes, login order and `--executor` choice, failed login stop, outbox lines, screen argv, cleanup guard and old folder naming (`$B/backend/tests/demo.vitest.ts`). Verify: `cd "$B/backend" && npm run typecheck && npm test -- tests/demo.vitest.ts` exits 0.
- [ ] T013 Add the chat sender seam tests to prove default delivery is unchanged and a passed sender is called (`$B/backend/tests/delivery.vitest.ts`). Verify: `cd "$B/backend" && npm test -- tests/delivery.vitest.ts` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T014 Run the typecheck and the demo and delivery tests on macOS (`$B/backend/tests/demo.vitest.ts`, `$B/backend/tests/delivery.vitest.ts`). Verify: `cd "$B/backend" && npm run typecheck && npm test -- tests/demo.vitest.ts tests/delivery.vitest.ts` exits 0 on macOS.
- [ ] T015 Run the same typecheck and tests on Linux (`$B/backend/tests/demo.vitest.ts`, `$B/backend/tests/delivery.vitest.ts`). Verify: `uname -s` prints `Linux` and `cd "$B/backend" && npm run typecheck && npm test -- tests/demo.vitest.ts tests/delivery.vitest.ts` exits 0.
- [ ] T016 Run the full backend suite once after implementation on macOS and report the result (`$B/backend/tests/`). Verify: `cd "$B/backend" && npm test` exits 0.
- [ ] T017 Write the manual demo scenario under the next free BOT number with one real logged-in executor and one no-login case, run it by hand and record the outcome (`$B/manual-testing-playbook/foundations/one-command-demo.md`). Verify: `test -f "$B/manual-testing-playbook/foundations/one-command-demo.md" && rg -n "demo" "$B/manual-testing-playbook"` prints the scenario lines.
- [ ] T018 Add the demo section to the user guide with the plan use, the yes, `--executor <kind>`, the outbox, `bots ui`, old folder naming and cleanup (`$B/USER-GUIDE.md`). Verify: `rg -n "bots demo" "$B/USER-GUIDE.md"` prints at least one line.
- [ ] T019 Add the feature catalog entry and link it in the catalog index (`$B/feature-catalog/foundations/one-command-demo.md`, `$B/feature-catalog/feature-catalog.md`). Verify: `rg -n "one-command-demo|bots demo" "$B/feature-catalog/foundations/one-command-demo.md" "$B/feature-catalog/feature-catalog.md"` prints the entry and its link.
- [ ] T020 Add the new scenario row under the next free BOT number and its precondition to the playbook index (`$B/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "demo" "$B/manual-testing-playbook"` prints the index line.
- [ ] T021 Write the demo entry in the changelog file of the next version (`$B/changelog/`). Verify: `rg -n "demo" "$B/changelog"` prints the entry line.
- [ ] T022 Validate this packet after the docs land (`$S/spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$S" --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The demo test suite prints all passed on macOS and Linux and the full backend suite exits 0
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../001-research-rupert-upgrades-for-skilled/research/research.md` section 7 Rank 5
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -n "REQ-0" "$S/spec.md"` prints each row.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n "demo\\.ts|delivery\\.ts" "$S/plan.md"` prints the plan lines.
- [ ] CHK-003 [P1] Dependencies identified and available. Verify: `rg -n "Dependency|git|executor" "$S/plan.md"` prints the dependency rows.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Code passes typecheck. Verify: `cd "$B/backend" && npm run typecheck` exits 0.
- [ ] CHK-011 [P0] No new warnings or skipped tests in the new suites. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts tests/delivery.vitest.ts` prints no skipped case.
- [ ] CHK-012 [P1] Error handling implemented for missing programs, declined yes, failed login and cleanup guard. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts` exits 0.
- [ ] CHK-013 [P1] Code follows existing module and injection patterns. Verify: `rg -n "export (async )?function" "$B/backend/lib/demo.ts"` lists the demo functions and `rg -n "export function deliverRecord" "$B/backend/lib/delivery.ts"` still exists.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: `rg -n "\\| Unmet \\|" "$S/acceptance-criteria.md"` prints no row.
- [ ] CHK-021 [P0] Manual demo scenario under the next free BOT number recorded. Verify: `rg -n "PASS|FAIL|SKIP" "$B/manual-testing-playbook/foundations/one-command-demo.md"` prints its outcome.
- [ ] CHK-022 [P1] Edge cases tested: declined yes, missing programs, failed login, SIGINT or SIGTERM cleanup and child refusal. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts` exits 0.
- [ ] CHK-023 [P1] Error scenarios validated with exit 4 and no folder left. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts` exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet implements a new feature and fixes no reported finding.

- [ ] CHK-FIX-001 [P0] N/A: no finding to classify. Verify: `rg -n "research_intent=fix_bug" "$S/spec.md"` prints no line.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets in the demo module or tests. Verify: `rg -n "sk-|api[_-]?key|token=" "$B/backend/lib/demo.ts" "$B/backend/tests/demo.vitest.ts"` prints no credential line.
- [ ] CHK-031 [P0] The real state root is never read or changed and every child gets the pinned demo root. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts` exits 0.
- [ ] CHK-032 [P1] Cleanup guard refuses a folder without the matching marker. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts` exits 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized on `bots demo`, the outbox and cleanup. Verify: `rg -n "bots demo|outbox\\.jsonl|demo-world\\.json" "$S/spec.md" "$S/plan.md" "$S/tasks.md"` prints matching lines in all three files.
- [ ] CHK-041 [P1] Code comments state the durable why and name no spec id. Verify: `rg -n "REQ-|T0[0-9]|008-one-command-demo" "$B/backend/lib/demo.ts"` prints no line.
- [ ] CHK-042 [P2] README or user docs updated. Verify: `rg -n "bots demo" "$B/USER-GUIDE.md"` prints at least one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp test worlds live under the test runner temp folder and never in the repository. Verify: `cd "$B/backend" && npm test -- tests/demo.vitest.ts` exits 0 and `git status --short` lists no new world folder.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `ls "$S/scratch"` prints no stray file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 0/9 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
