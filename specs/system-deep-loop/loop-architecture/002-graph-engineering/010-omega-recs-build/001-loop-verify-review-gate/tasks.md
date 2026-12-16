---
title: "Tasks: Phase 1: loop-verify-review-gate"
description: "Ordered tasks for the five work packages of the verify review gate. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "loop verify review gate tasks"
  - "verify review row tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: loop-verify-review-gate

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

Three shell variables shorten the commands below. `SUITE` is `.skilled/skills/system-deep-loop/deep-loop/scripts/tests`. `RUNNER` is `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. `FLOW` is `.skilled/commands/deep/assets/deep-loop.yaml`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the R5 recommendation resolves (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -n '^### R5 ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints one line.
- [ ] T002 Record the suite count before the first edit (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/` prints `ℹ tests 113` and `ℹ fail 0`.
- [ ] T003 Record the six row-kind filters and the approved-contract read (`RUNNER`). Verify: `rg -n "row.kind === 'rebind' \|\| row.kind === 'baseline'|row.kind !== 'rebind'" RUNNER` prints the filter lines and `rg -n 'approved = row.contract' RUNNER` prints one line.
- [ ] T004 Confirm the `:auto` pin follows `check` alone (`FLOW`). Verify: `rg -n 'Proceed to step_pin_contract after step_check_contract exits 0' FLOW` prints one line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: One work-row predicate (REQ-006)

- [x] T005 Add `isWorkRow(row)` that returns true only for a row with no `kind`, and use it at the six filters (`RUNNER`). Verify: `rg -c 'isWorkRow' RUNNER` prints 7 or more and `node --test SUITE/` prints `ℹ tests 113` and `ℹ fail 0`. Done 2026-12-13: `rg -c 'isWorkRow' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed `7`, `node --check` exited 0, no enumerated kind filter remains, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 114` and `ℹ fail 0`.
- [x] T006 Prove that a row with `kind: "future_kind"` that also carries `item`, `round` and `status: "failed"` changes neither `status` nor `next` nor the failure count (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `a non-work row leaves status unchanged` test passes. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `✔ a non-work row leaves status unchanged`, `ℹ tests 114` and `ℹ fail 0`.

### WP2: Review prompt and verdict row (REQ-001, REQ-002)

- [x] T007 Add `review-prompt`, which prints the Loop row, each mutating item's id, evidence bar and verify, the protected paths, the three questions and the answer lines (`RUNNER`). Verify: `node RUNNER review-prompt --packet <fixture>` prints one `ITEM <id>` template line per mutating item. Done 2026-12-13: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review-prompt --packet <fixture>` printed the goal.md Loop row, `ITEM repair independent=yes|no covers=yes|no fails_on_wrong=yes|no` and the protected path without its contents, exiting 0; `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exited 0 and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 125` and `ℹ fail 0`.
- [x] T008 Add `parseVerifyReview` with a fail-closed verdict and the `review` subcommand with `--executor`, `--model`, `--output`, `--unavailable` and `--reason` (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `review records a passing verdict with the current digests` test passes. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `✔ review records a passing verdict with the current digests`, `✔ review records an unavailable verdict without an answer file`, `ℹ tests 124` and `ℹ fail 0`.
- [x] T009 Refuse `--executor native` and an unknown kind with exit 1 and no row, and store the digests under `reviewed`, never `contract` (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `review refuses a native reviewer` test passes. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `✔ review refuses a native reviewer`, `ℹ tests 124` and `ℹ fail 0`.
- [x] T010 Prove one `no`, a missing item, an unknown item, a duplicate item, an echoed template line and an empty answer each record `fail` with a flaw, and that the printed prompt round-trips through the parser (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 118. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 124` and `ℹ fail 0`, with the six fail cases passing as `review records a fail verdict and the reviewer flaw for a no answer`, `review records a missing item as a fail`, `review records an unknown item as a fail and keeps it out of the row`, `review records a duplicate item as a fail`, `review records an echoed template line as a fail` and `review records an empty answer file as a fail`, and `parseVerifyReview names each failing item in its flaws` proving the flaw names the item; the printed prompt round trip now passes as `review-prompt prints the paths and the template that round-trips through the parser`, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 125` and `ℹ fail 0`.

### WP3: The pin gate (REQ-003)

- [x] T011 Add `--require-review` to `rebind` with `latestPassingReview`, store `loop_shape_sha256` on every rebind row, and when an approved contract exists refuse a changed goal.md, a changed protected file or a missing or changed `loop_shape_sha256` (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `rebind --require-review refuses without a current passing review` test passes. Done 2026-12-13: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exited 0, `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 130` and `ℹ fail 0`, and the new `rebind --require-review refuses without a current passing review` test passed.
- [x] T012 Prove the refusal with no review and with a review of an older `loop.md`, the refusal of a changed protected file under an approved contract even with a passing review, the refusal of a baseline-skip edit under an approved contract even with a passing review, the acceptance of a contract with no mutating item without a review row, and acceptance after a passing review of the current one (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 122. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 130` and `ℹ fail 0`, with the five gate tests passing (refusals with no review and with a review of an older `loop.md`, a changed protected file, the exact baseline-skip message, the no-mutating acceptance and the current-contract acceptance), and every refusal test compared the state file before and after.

### WP4: Workflow, command and docs (REQ-004, REQ-005, REQ-007)

- [x] T013 Add `step_verify_review`, gate `step_auto_ready` on a passing verdict, pin with `rebind --require-review` in `:auto` and add a fourth `step_resume_check` condition that `loop-state.jsonl` holds a row carrying `contract`, so a rerun after a failed or unavailable review routes to `step_check_contract` instead of `phase_loop` (`FLOW`). Verify: `rg -n 'step_verify_review|--require-review|row carrying .contract.' FLOW` prints the step, the pin and the resume condition. Done 2026-12-13: the step verify printed 17 matches including `step_verify_review:` at line 46 and the resume condition at line 11, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 133`, `ℹ pass 133` and `ℹ fail 0`.
- [x] T014 Add the verify-change branch to `gate_rebind_approval` so a passing review authorizes the `:auto` rebind and a fail or unavailable verdict stops with `verify change needs approval` (`FLOW`). Verify: `rg -n 'verify change needs approval' FLOW` prints one line. Done 2026-12-13: `rg -c 'verify change needs approval' .skilled/commands/deep/assets/deep-loop.yaml` printed `1`, the YAML parsed, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 133` and `ℹ fail 0`.
- [x] T015 Add a workflow text test for T013 and T014, including the resume condition (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 123. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 133` and `ℹ fail 0`, with the new `deep-loop workflow gates the auto pin on a passing verify review` test passing and now also asserting the file contains `verify change needs approval`.
- [x] T016 [P] Add `--review-executor`, `--review-model` and `--no-review` to the argument hint, rewrite the `:auto` start rule with the `--no-review` opt-out and the summary (`.skilled/commands/deep/loop.md`). Verify: `rg -n 'review-executor|no-review' .skilled/commands/deep/loop.md` prints the hint and the start rule. Done 2026-12-13: `rg -n 'review-executor|no-review' .skilled/commands/deep/loop.md` printed lines 3 and 74, `rg -n 'after .loop.cjs check. passes' .skilled/commands/deep/loop.md` printed nothing, and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` printed `[runtime-mirror-sync] PASS: 279 mirrors across 10 trees are in sync.`
- [x] T017 [P] Add the verdict to the approval and rebind displays and add the Verify Review Failed and Verify Review Unavailable displays (`.skilled/commands/deep/assets/deep-loop-presentation.txt`). Verify: `rg -n 'Verify Review' .skilled/commands/deep/assets/deep-loop-presentation.txt` prints both headings. Done 2026-12-13: `rg -n 'Verify Review' .skilled/commands/deep/assets/deep-loop-presentation.txt` printed lines 160 and 174, and the same mirror check printed `[runtime-mirror-sync] PASS: 279 mirrors across 10 trees are in sync.`
- [x] T018 [P] Document the row kind, both subcommands, the rebind flag, the `--no-review` flag, the `review_opt_out` field, the refusals and the forged-answer limit (`.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md`). Verify: `rg -c 'verify_review|require-review' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 3 or more. Done 2026-12-13: `rg -c 'verify_review|require-review' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` printed `13`, and `rg -n 'review_opt_out|no-review' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` printed the `review_opt_out` field row and the `rebind --no-review` paragraph.
- [x] T019 [P] Name the review step in the mode docs (`.skilled/skills/system-deep-loop/deep-loop/SKILL.md` and `README.md`). Verify: `rg -n 'review-prompt' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints one line. Done 2026-12-13: `test "$(rg -c 'review-prompt' .skilled/skills/system-deep-loop/deep-loop/SKILL.md)" -ge 1 && rg -n 'fails_on_wrong|verify review' .skilled/skills/system-deep-loop/deep-loop/README.md` exited 0 and printed the README review paragraphs; SKILL.md now names `step_verify_review`, `review-prompt`, `review`, `rebind --require-review` and `rebind --no-review`.
- [x] T020 [P] Create `review-command.md` and `verify-review-gate.md`, update `rebind-command.md` and `execution-modes.md` and index both new entries (`.skilled/skills/system-deep-loop/deep-loop/feature-catalog/`). Verify: `rg -n 'review-command.md|verify-review-gate.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints two lines. Done 2026-12-13: the verify printed lines 233 and 301, `test "$(rg -c 'review-command.md|verify-review-gate.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md)" = 2` exited 0, and `rg -n 'require-review' .../runner-commands/rebind-command.md` printed three lines; the package validator reports only the two `auto-verify-review-gate.md` source paths T021 creates.
- [x] T021 [P] Create `command-flow/auto-verify-review-gate.md`, extend `state-binding/verify-swap-needs-rebind.md` and register both (`.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/`). Verify: the playbook package validator prints `violations=0`. Done 2026-12-13: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` printed `PASS package=system-deep-loop/deep-loop tier=FAIL_CLOSED scenarios=29 categories=6 operator=29 routing_gold_excluded=0 violations=0 warnings=0` and exited 0; the new conversation block parses with 8 setup, 3 launch-setup and 2 turn commands and every command passes `bash -n`.

### WP5: Operator opt-out (REQ-009)

WP5 starts after WP3, because `--no-review` sits on `rebind`, and its workflow tasks start after T013 adds `step_verify_review`.

- [x] T026 Add `--no-review` to `rebind`, writing `review_opt_out: true` on the pin row and refusing it beside `--require-review` with exit 2 (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0`, `ℹ tests` is at least 124 and the new `rebind --no-review records the opt-out` test passes. Done 2026-12-13: the step verify printed `ℹ tests 132`, `ℹ pass 132`, `ℹ fail 0`, and `rebind --no-review records the opt-out` passed.
- [x] T027 Prove `rebind --no-review --require-review` exits 2 with the state file unchanged (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 125. Done 2026-12-13: the step verify printed `ℹ fail 0` at `ℹ tests 132`, and `rebind --no-review --require-review exits 2 without touching the state file` passed.
- [x] T028 Add the `--no-review` branch that skips `step_verify_review`, writes no `verify_review` row, pins and rebinds with `rebind --no-review`, stops a verify swap with `verify change needs approval` and refuses `--no-review` beside `--review-executor` as a usage error (`FLOW`). Verify: `rg -n -- '--no-review' FLOW` prints the branch and the pin. Done 2026-12-13: `rg -n -- '--no-review' .skilled/commands/deep/assets/deep-loop.yaml` printed 10 lines, including `no_review_branch` and `usage_rule` at lines 50-51, `on_no_review` at line 81, `command_auto_no_review` at line 85 and the verify-swap stop at line 99.
- [x] T029 Extend the workflow text test from T015 with the `--no-review` branch (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 125. Done 2026-12-13: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 133`, `ℹ pass 133` and `ℹ fail 0`; the single file printed `ℹ tests 121` and `ℹ fail 0` with `deep-loop workflow gates the auto pin on a passing verify review` passing its new `--no-review` assertions.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T022 Run the whole suite from the final state (`SUITE/`). Verify: `node --test SUITE/` prints `ℹ fail 0` and `ℹ tests` at or above 125.
- [ ] T023 Run the contract drift and mirror checks (`.skilled/commands/deep/`). The drift check is a no-regression check for /deep:review and /deep:research only and does not cover /deep:loop. Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK` and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
- [ ] T024 Run the new playbook scenario live with `--review-executor=cli-codex` on a fixture whose mutating item has the evidence bar `out.txt lists the three input words in sorted order` and the verify `test -f out.txt` (`command-flow/auto-verify-review-gate.md`). Verify: the run stops before round one and `loop-state.jsonl` holds one `verify_review` row with `"verdict":"fail"`.
- [ ] T025 Validate this packet (`spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/001-loop-verify-review-gate --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: T024 shows a failing review stopping an `:auto` run before round one
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `decision-record.md`
- **Acceptance**: See `acceptance-criteria.md`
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

- [ ] CHK-001 [P0] The recommendation resolves: `rg -n '^### R5 ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints one line.
- [ ] CHK-002 [P0] The approach is decided: `rg -c 'ADR-00[1-5]' spec.md` prints 5 or more.
- [ ] CHK-003 [P1] The suite is green before the first edit: `node --test SUITE/` prints `ℹ fail 0`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The runner parses: `node --check RUNNER` exits 0.
- [ ] CHK-011 [P0] No enumerated kind filter remains: `rg -n "row.kind === 'rebind' \|\| row.kind === 'baseline'" RUNNER` prints nothing.
- [ ] CHK-012 [P1] A refusal leaves the state file unchanged: the native and require-review refusal tests compare the state file before and after.
- [ ] CHK-013 [P1] Comments carry no task, finding or spec ids: `rg -n 'REQ-|ADR-|T0[0-9][0-9]|specs/' RUNNER` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-001 to AC-003 hold: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` with the review, prompt and rebind tests passing.
- [ ] CHK-021 [P0] AC-004 and AC-005 hold: the workflow text test passes and T024 stops the live run.
- [ ] CHK-022 [P1] A review row is not a work row: `node --test SUITE/loop.test.cjs` includes `a non-work row leaves status unchanged` as passing.
- [ ] CHK-023 [P1] An empty answer fails closed: `node --test SUITE/loop.test.cjs` includes the empty-answer case as passing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] The gap is `class-of-bug`, a pin no independent check backs: `rg -n 'R5' spec.md` prints the requirements.
- [ ] CHK-FIX-002 [P0] Every pin path is gated: `rg -n "kind: 'rebind'" RUNNER` prints one writer and it reads `--require-review` and `--no-review`.
- [ ] CHK-FIX-003 [P0] Every row-kind consumer reads `isWorkRow`: `rg -n "row.kind" RUNNER` prints only `isWorkRow`, the baseline lookup in `baselineFor` and the review lookup in `latestPassingReview`. The two rebind boundaries read `rows[index].kind` and stay.
- [ ] CHK-FIX-004 [P0] Adversarial answers are tabled: the parser tests cover a duplicate item, an unknown item, an empty answer and an echoed template line.
- [ ] CHK-FIX-005 [P1] The matrix axes are listed: `rg -n 'Matrix axes' plan.md` prints one line.
- [ ] CHK-FIX-006 [P1] The review row never approves a contract: `rg -n 'reviewed' RUNNER` prints the row builder and no `contract:` key sits beside it.
- [ ] CHK-FIX-007 [P2] Evidence is pinned to the closing commit: `git log -1 --format=%H` matches the commit the handoff names.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No `:auto` pin without a current passing review: the require-review tests pass.
- [ ] CHK-031 [P0] A review cannot authorize a goal, protected or loop-shape change: the require-review tests with a changed protected file and with a baseline-skip edit refuse.
- [ ] CHK-032 [P1] The prompt embeds paths, not file contents: `node RUNNER review-prompt --packet <fixture>` prints the protected path and not its text.
- [ ] CHK-033 [P0] An opt-out is always logged: the T026 test shows `review_opt_out: true` on the pin row.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The contract doc names the row and the flag: `rg -c 'verify_review|require-review' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 3 or more.
- [ ] CHK-041 [P1] The command doc no longer says `:auto` starts after `check` alone: `rg -n 'after .loop.cjs check. passes' .skilled/commands/deep/loop.md` prints nothing.
- [ ] CHK-042 [P2] The catalog links both new entries: `rg -c 'review-command.md|verify-review-gate.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints 2.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Reviewer answers and fixtures stay in scratch: `ls scratch/` in the fixture packet holds the answer file and nothing lands outside the packet.
- [ ] CHK-051 [P1] scratch/ cleaned before completion: this packet's `scratch/` holds no build output.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | [ ]/13 |
| P1 Items | 12 | [ ]/12 |
| P2 Items | 2 | [ ]/2 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
