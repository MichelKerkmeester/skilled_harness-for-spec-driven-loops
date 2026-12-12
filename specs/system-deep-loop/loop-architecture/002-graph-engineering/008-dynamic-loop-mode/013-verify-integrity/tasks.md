---
title: "Tasks: Verify Integrity"
description: "Ordered tasks for the five work packages. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "verify integrity tasks"
  - "protected file digest tasks"
  - "baseline and failure cap tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Verify Integrity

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

Two shell variables shorten the commands below. `SUITE` is `.skilled/skills/system-deep-loop/deep-loop/scripts/tests`. `RUNNER` is `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the four research recommendations this phase builds resolve (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^### R[1-4] ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4.
- [ ] T002 Record the current suite count before the first edit (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/` prints `ℹ tests 93` and `ℹ fail 0`.
- [ ] T003 Read the three functions the rules change (`RUNNER`). Verify: `rg -n 'function contractDigests|function validateRecordOptions|function getStatus' RUNNER` prints three lines, at 387, 942 and 699.
- [ ] T004 Confirm the runner still accepts a swapped verify today (`SUITE/loop.test.cjs`). Verify: `rg -n 'stays recoverable through repaired' SUITE/loop.test.cjs` prints one line at 1259.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Protected files in the contract digest

- [ ] T005 Parse the optional `protected:` line into one path per entry, resolve each from the project root and reject an empty entry, a directory and a line that carries a pipe (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `rejects an empty protected path` test passes.
- [ ] T006 Add one sha256 per protected file to `contractDigests` and to the rebind row (`RUNNER`). Verify: `rg -c 'protected_sha256' RUNNER` prints 4 or more.
- [ ] T007 Refuse a missing or unreadable protected file at check, and widen the changed-contract refusal to name a protected file (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `refuses a missing protected file at check` test passes.
- [ ] T008 Prove both directions, a matching protected file that records and a changed one that refuses until rebind (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 97.

### WP2: Verify swaps and always-true commands

- [ ] T009 Create the detector that decides whether a command could fail, covering `true`, `:`, `exit 0`, `exit 0 `, `true; true` and `echo done` (`deep-loop/scripts/loop-verify-command.cjs`). Verify: `node --test SUITE/loop-verify-command.test.cjs` prints `ℹ fail 0`.
- [ ] T010 Test every accepted form such as `node --test` and `rg -n approved decision-record.md`, and every refused form (`SUITE/loop-verify-command.test.cjs`). Verify: `node --test SUITE/loop-verify-command.test.cjs` prints `ℹ fail 0` with at least 10 tests.
- [ ] T011 Refuse an empty, whitespace-only or always-true verify cell at check and name the offending command (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `rejects an always-true verify at check` test passes.
- [ ] T012 Refuse a repaired row whose `new_cmd` differs from the declared verify and name `rebind` as the repair (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `refuses a repaired verify that differs from the declared one` test passes.
- [ ] T013 Rewrite the recovery test so its repair keeps the declared verify and its always-true case moves to the refusal test (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `rg -c "new-cmd', 'true'" SUITE/loop.test.cjs` prints 0.

### WP3: Baseline must fail

- [ ] T014 Capture the baseline in `next` for the first ready mutating unit that has no baseline row and append one `kind: "baseline"` row before printing it (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `next baselines a mutating unit before it is offered` test passes.
- [ ] T015 Parse the `baseline: skip <id> because <reason>` line, reject an unknown id and reject a skip with no reason (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `rejects a baseline skip with no reason` test passes.
- [ ] T016 Refuse a `verified` record whose unit baseline exited zero, and accept it when the baseline failed or the unit is skipped (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `refuses verified when the baseline already passed` test passes.
- [ ] T017 Prove the lazy capture in `record --run` for a unit with no baseline row, so a command run after a writer still refuses the pass (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 103.

### WP4: Failure cap

- [ ] T018 Parse `failure cap: <n>` from `loop.md` with a default of 3 and reject a value that is not a positive integer (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `rejects a failure cap that is not a positive integer` test passes.
- [ ] T019 Count `failed` rows per unit and return `no_progress` with a reason naming the unit, read before the `blocked` check (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `stops a list loop at the failure cap` test passes.
- [ ] T020 Prove the cap on list, graph and rotation shapes, at the cap and one failure below it, and prove a `record` is refused at the cap (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and `ℹ tests` is at least 109.

### WP5: Docs and command flow

- [ ] T021 Document the `protected` line, the baseline row, the baseline skip line, the swap rule, the cap and the new stop order (`deep-loop/references/loop-contract.md`). Verify: `rg -c 'protected|baseline: skip|failure cap|verify change needs rebind' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 4 or more.
- [ ] T022 State the four rules in the build and run steps (`deep-loop/SKILL.md`) and in the quick start (`deep-loop/README.md`). Verify: `rg -c 'protected|baseline|failure cap' .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints a non-zero count for both files.
- [ ] T023 Route the new refusals and name the baseline step in the command doc (`commands/deep/loop.md`) and its workflow (`commands/deep/assets/deep-loop.yaml`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`.
- [ ] T024 Present a refused verify swap and a cap stop as their own lines (`commands/deep/assets/deep-loop-presentation.txt`). Verify: `rg -c 'verify change|failure cap' .skilled/commands/deep/assets/deep-loop-presentation.txt` prints 2 or more.
- [ ] T025 Add the protected-files guard entry and update the verified-record guard, the record, check and stop-value entries and the catalog table (`deep-loop/feature-catalog`). Verify: `rg -c 'protected-files' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints 1 or more.
- [ ] T026 Add the four single-prompt scenarios and register their group (`deep-loop/manual-testing-playbook`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` prints `violations=0`.
- [ ] T027 Regenerate the runtime mirrors for the edited command files (`sync-runtime-mirrors.cjs`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T028 Run the whole deep-loop node suite (`SUITE/`). Verify: `node --test SUITE/` prints `ℹ fail 0` and a `ℹ tests` count at or above 93.
- [ ] T029 Rerun the contract drift and mirror checks over every edited command file (`commands/deep`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK` and `sync-runtime-mirrors.cjs --check` prints `PASS`.
- [ ] T030 Close the packet with a strict validation run (`013-verify-integrity`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/013-verify-integrity --strict` prints `RESULT: PASSED`.
- [ ] T031 Record what changed and the commands that proved it (`implementation-summary.md`). Verify: `rg -c 'loop.cjs|loop-verify-command.cjs|loop-contract.md' implementation-summary.md` prints 3 or more.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The four rules each hold a happy path and a failure case in the node suite
- [ ] `node --test SUITE/` prints `ℹ fail 0` and strict validation prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../009-omega-study/research/research.md` sections R1 to R4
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

- [ ] CHK-001 [P0] The four recommendations resolve: `rg -c '^### R[1-4] ' ../009-omega-study/research/research.md` prints 4.
- [ ] CHK-002 [P0] The technical approach is decided: `rg -n 'ADR-013-002|ADR-013-003|ADR-013-004' spec.md` prints three lines.
- [ ] CHK-003 [P1] The runner suite is green before the first edit: `node --test SUITE/` prints `ℹ fail 0`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The runner parses: `node --check RUNNER` exits 0.
- [ ] CHK-011 [P0] The new module parses: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop-verify-command.cjs` exits 0.
- [ ] CHK-012 [P1] A refusal leaves the state file unchanged: `rg -n 'assertRecordRefusedWith' SUITE/loop.test.cjs` prints the helper and its uses.
- [ ] CHK-013 [P1] The detector has no dependency beyond `node:` built-ins: `rg -n 'require\(' .skilled/skills/system-deep-loop/deep-loop/scripts/loop-verify-command.cjs` prints only `node:` modules.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-001 to AC-003 hold: `node --test SUITE/loop.test.cjs SUITE/loop-verify-command.test.cjs` prints `ℹ fail 0`.
- [ ] CHK-021 [P0] AC-004 and AC-005 hold: `node --test SUITE/loop.test.cjs` prints the baseline and cap tests as passing.
- [ ] CHK-022 [P1] A passing baseline is refused: `rg -n 'baseline already passed' SUITE/loop.test.cjs` prints one line.
- [ ] CHK-023 [P1] The cap names the unit: `rg -n 'failed .* times' RUNNER` prints the reason builder.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each rule names its class: `rg -n 'REQ-00[1-5]' spec.md` prints each requirement with its work package.
- [ ] CHK-FIX-002 [P0] Every producer of a verified row reads the baseline: `rg -n 'recordedStatus' RUNNER` prints the one assignment.
- [ ] CHK-FIX-003 [P0] Every consumer of the row contract is updated: `rg -n 'goal_sha256' .skilled/skills/system-deep-loop .skilled/commands/deep` prints the runner, the contract doc and the tests.
- [ ] CHK-FIX-004 [P0] Adversarial command forms are tabled: `rg -c "true|exit 0|:" SUITE/loop-verify-command.test.cjs` prints a count above 10.
- [ ] CHK-FIX-005 [P1] The matrix axes are listed in `plan.md`: `rg -n 'Matrix axes' plan.md` prints one line.
- [ ] CHK-FIX-006 [P1] The timeout path still refuses a pass: `node --test SUITE/loop.test.cjs` includes `marks a timed out verify as failed without an exit code` as passing.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit named in `implementation-summary.md`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No command reaches the row contract without a digest: `rg -n 'protected_sha256' RUNNER` prints the digest builder and the comparison.
- [ ] CHK-031 [P0] A protected path is resolved from the project root: `rg -n 'project_root' RUNNER` prints the binding and the protected resolution.
- [ ] CHK-032 [P1] A protected entry that is a directory is refused: `node --test SUITE/loop.test.cjs` includes the directory case as passing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The contract doc names every new rule: `rg -c 'protected|baseline: skip|failure cap' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 4 or more.
- [ ] CHK-041 [P1] The command doc routes the swap refusal: `rg -n 'rebind' .skilled/commands/deep/loop.md` prints the repair line.
- [ ] CHK-042 [P2] The catalog links the new guard: `rg -n 'protected-files.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Working files stay in scratch: `git status --porcelain` lists no untracked file outside the packet and its mirrors.
- [ ] CHK-051 [P1] The test files sit beside the script they test: `ls SUITE` lists `loop.test.cjs` and `loop-verify-command.test.cjs`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | [ ]/12 |
| P1 Items | 13 | [ ]/13 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->
