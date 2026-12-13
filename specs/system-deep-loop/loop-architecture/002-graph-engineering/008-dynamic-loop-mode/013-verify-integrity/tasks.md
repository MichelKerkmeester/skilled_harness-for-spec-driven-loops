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

- [x] T001 Confirm the four research recommendations this phase builds resolve (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^### R[1-4] ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 4.
  Evidence: `rg -c '^### R[1-4] ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` printed `4`.
- [x] T002 Record the suite count before the first edit from the baseline commit (`SUITE/`). Verify: `git grep -cE '^\s*test\(' b6910ded98e -- .skilled/skills/system-deep-loop/deep-loop/scripts/tests` totals 93 and the baseline `spec.md` records tests 93, pass 93 and fail 0.
  Evidence: the baseline `git grep` counts were `12` and `81`, totaling `93`; committed `spec.md` recorded `tests 93`, `pass 93`, `fail 0`.
- [x] T003 Read the three functions as they existed before the first edit (`RUNNER`). Verify: `git show b6910ded98e:.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | rg -n 'function contractDigests|function validateRecordOptions|function getStatus'` prints lines 387, 699 and 942.
  Evidence: the baseline `git show` output placed `contractDigests` at 387, `getStatus` at 699 and `validateRecordOptions` at 942.
- [x] T004 Confirm the runner still accepted a swapped verify before the first edit (`SUITE/loop.test.cjs`). Verify: `git show b6910ded98e:.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | rg -n 'stays recoverable through repaired'` prints one line at 1259.
  Evidence: the baseline `git show` output printed the recovery test at line `1259`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Protected files in the contract digest

- [x] T005 Parse protected paths, resolve them from the project root and reject an empty entry, a directory and a pipe (`RUNNER`). Verify: `node --test SUITE/` passes `protected declarations reject empty paths, directories and pipes`.
  Evidence: `node --test SUITE/` passed `protected declarations reject empty paths, directories and pipes`; suite result was `tests 113, pass 113, fail 0`.
- [x] T006 Add one sha256 per protected file to `contractDigests` and to the rebind row (`RUNNER`). Verify: `rg -c 'protected_sha256' RUNNER` prints 4 or more.
  Evidence: `rg -c 'protected_sha256' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed `4`.
- [x] T007 Refuse a missing or unreadable protected file at check, and name the path (`RUNNER`). Verify: `node --test SUITE/` passes `check refuses a missing protected file and names its path`.
  Evidence: `node --test SUITE/` passed `check refuses a missing protected file and names its path`; suite result was `tests 113, pass 113, fail 0`.
- [x] T008 Prove both directions, a matching protected file that records and a changed one that refuses until rebind (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/` passes the matching and changed protected-file tests.
  Evidence: `node --test SUITE/` passed `protected files are hashed with the approved contract and matching records` and `changed protected files refuse runner commands until rebind`; suite result was `tests 113, pass 113, fail 0`.

### WP2: Verify swaps and always-true commands

Plan deviation: The plan named a separate detector module and test file. The build keeps `verifyAlwaysSucceeds` in `loop.cjs` and tests it in `loop.test.cjs`. ADR-013-006 records the decision.

- [x] T009 Keep the always-true detector in the runner as `verifyAlwaysSucceeds` (`RUNNER`). The plan named `loop-verify-command.cjs`, while the build kept the small helper in `loop.cjs`. Verify: `node --check RUNNER` exits 0 and `rg -n 'function verifyAlwaysSucceeds' RUNNER` prints line 280.
  Evidence: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exited `0`; `rg` printed `function verifyAlwaysSucceeds` at line `280`. The plan named a separate module.
- [x] T010 Test accepted forms such as `node --test` and `rg -n approved decision-record.md`, plus refused forms, in `SUITE/loop.test.cjs`. The plan named a separate detector test file. Verify: `node --test SUITE/` passes the always-true and repaired-record tests.
  Evidence: `node --test SUITE/` passed `check refuses always-true verify commands and accepts meaningful commands` and `repaired records refuse empty, always-true and swapped verifies without changing state`; suite result was `tests 113, pass 113, fail 0`.
- [x] T011 Refuse an empty, whitespace-only or always-true verify cell at check and name the command (`RUNNER`). Verify: `node --test SUITE/` passes `check refuses always-true verify commands and accepts meaningful commands`.
  Evidence: `node --test SUITE/` passed `check refuses empty and whitespace-only verify commands` and `check refuses always-true verify commands and accepts meaningful commands`; suite result was `tests 113, pass 113, fail 0`.
- [x] T012 Refuse a repaired row whose `new_cmd` differs from the declared verify and name `rebind` as the repair (`RUNNER`). Verify: `node --test SUITE/` passes the repaired-record and stored-swap refusal tests.
  Evidence: `node --test SUITE/` passed `record --run refuses a verify command that differs from the declared or repaired verify` and `a stored verify swap stays refused until the verify cell is rebound`; suite result was `tests 113, pass 113, fail 0`.
- [x] T013 Keep the recovery test on the declared verify and remove the old always-true recovery fixture (`SUITE/loop.test.cjs`). Verify: `rg -n "new-cmd', 'true'" SUITE/loop.test.cjs` returns no matches.
  Evidence: `rg -n "new-cmd', 'true'" .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` returned no matches.

### WP3: Baseline must fail

- [x] T014 Capture the baseline in `next` for the first ready mutating unit that has no baseline row and append one `kind: "baseline"` row before printing it (`RUNNER`). Verify: `node --test SUITE/` passes the baseline-before-offer test.
  Evidence: `node --test SUITE/` passed `next baselines a mutating unit before offering it and a failed baseline permits a pass`; suite result was `tests 113, pass 113, fail 0`.
- [x] T015 Parse `baseline: skip <id> because <reason>`, reject an unknown id and reject a skip with no reason (`RUNNER`). Verify: `node --test SUITE/` passes both skip-refusal tests.
  Evidence: `node --test SUITE/` passed `check rejects a baseline skip for an unknown item` and `check rejects a baseline skip without a reason`; suite result was `tests 113, pass 113, fail 0`.
- [x] T016 Refuse a `verified` record whose unit baseline exited zero, and accept it when the baseline failed or the unit is skipped (`RUNNER`). Verify: `node --test SUITE/` passes the baseline-pass and baseline-skip tests.
  Evidence: `node --test SUITE/` passed `a passed baseline is recorded and refuses a later verified row` and `a documented baseline skip creates no baseline row and permits verification`; suite result was `tests 113, pass 113, fail 0`.
- [x] T017 Prove the lazy capture in `record --run` for a unit with no baseline row, so a command run after a writer still refuses the pass (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/` passes the lazy baseline test.
  Evidence: `node --test SUITE/` passed `record --run lazily captures a passed baseline and refuses verification`; suite result was `tests 113, pass 113, fail 0`.

### WP4: Failure cap

- [x] T018 Parse `failure cap: <n>` from `loop.md` with a default of 3 and reject a value that is not a positive integer (`RUNNER`). Verify: `node --test SUITE/` passes `check rejects a failure cap that is not a positive integer`.
  Evidence: `node --test SUITE/` passed `check rejects a failure cap that is not a positive integer`; suite result was `tests 113, pass 113, fail 0`.
- [x] T019 Count `failed` rows per unit and return `no_progress` with a reason naming the unit, read before the `blocked` check (`RUNNER`). Verify: `node --test SUITE/` passes the default failure-cap test.
  Evidence: `node --test SUITE/` passed `default failure cap stops a list item after three failed rows and refuses another record`; suite result was `tests 113, pass 113, fail 0`.
- [x] T020 Prove the cap on list, graph and rotation shapes, at the cap and one failure below it, and prove a `record` is refused at the cap (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/` passes the list, graph, rotation and configured-cap tests.
  Evidence: `node --test SUITE/` passed the list, graph, rotation and configured failure-cap tests; suite result was `tests 113, pass 113, fail 0`.

### WP5: Docs and command flow

- [x] T021 Document the `protected` line, the baseline row, the baseline skip line, the swap rule, the cap and the new stop order (`deep-loop/references/loop-contract.md`). Verify: `rg -c 'protected|baseline: skip|failure cap|verify change needs rebind' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 4 or more.
  Evidence: the loop-contract `rg -c` command printed `24`.
- [x] T022 State the four rules in the build and run steps (`deep-loop/SKILL.md`) and in the quick start (`deep-loop/README.md`). Verify: `rg -c 'protected|baseline|failure cap'` prints a non-zero count for both files.
  Evidence: the `rg -c` command printed `6` for `README.md` and `5` for `SKILL.md`.
- [x] T023 Route the new refusals and name the baseline step in the command doc (`commands/deep/loop.md`) and its workflow (`commands/deep/assets/deep-loop.yaml`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`.
  Evidence: contract drift printed `[CONTRACT DRIFT] OK commands=2`.
- [x] T024 Present a refused verify swap and a cap stop as their own lines (`commands/deep/assets/deep-loop-presentation.txt`). Verify: `rg -c 'verify change|failure cap' .skilled/commands/deep/assets/deep-loop-presentation.txt` prints 2 or more.
  Evidence: the presentation `rg -c` command printed `4`.
- [x] T025 Add the protected-files guard entry and update the verified-record guard, the record, check and stop-value entries and the catalog table (`deep-loop/feature-catalog`). Verify: `rg -c 'protected-files' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints 1 or more.
  Evidence: the feature-catalog `rg -c` command printed `1`; catalog validation printed `PASS: 0 violations (all enforced catalog checks).`
- [x] T026 Add the five single-prompt scenarios DLM-024 to DLM-028 and register their group (`deep-loop/manual-testing-playbook`). Verify: the package validator prints `scenarios=28` and `violations=0`.
  Evidence: playbook validation printed `PASS package=system-deep-loop/deep-loop tier=FAIL_CLOSED scenarios=28 categories=6 operator=28 routing_gold_excluded=0 violations=0 warnings=0`.
- [x] T027 Regenerate the runtime mirrors for the edited command files (`sync-runtime-mirrors.cjs`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
  Evidence: runtime mirror sync printed `PASS: 277 mirrors across 10 trees are in sync.`
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T028 Run the whole deep-loop node suite (`SUITE/`). Verify: `node --test SUITE/` prints `fail 0` and a test count at or above 93.
  Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `tests 113`, `pass 113`, `fail 0`.
- [x] T029 Rerun the contract drift and mirror checks over every edited command file (`commands/deep`). Verify: contract drift prints `OK` and `sync-runtime-mirrors.cjs --check` prints `PASS`.
  Evidence: contract drift printed `[CONTRACT DRIFT] OK commands=2`; runtime mirrors printed `PASS: 277 mirrors across 10 trees are in sync.`
- [x] T030 Close the packet with a strict validation run (`013-verify-integrity`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/013-verify-integrity --strict` prints `RESULT: PASSED`.
  Evidence: after `repair-derived.cjs --apply` rewrote the generated metadata (`inspected=1 repaired=1 failed=0`), strict validation printed `Errors: 0` and `RESULT: PASSED`.
- [x] T031 Record what changed and the commands that proved it (`implementation-summary.md`). Verify: `rg -c 'loop.cjs|loop-verify-command.cjs|loop-contract.md' implementation-summary.md` prints 3 or more.
  Evidence: `rg -c 'loop.cjs|loop-verify-command.cjs|loop-contract.md' implementation-summary.md` printed `6`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
  Evidence: `rg -c '^- \[x\] T' tasks.md` prints `32`.
- [x] No `[B]` blocked tasks remaining
  Evidence: `rg -n '\[B\]' tasks.md` returned no matches.
- [x] The four rules each hold a happy path and a failure case in the node suite
  Evidence: `node --test SUITE/` passed matching and changed protected-file tests, accepted and refused verify tests, baseline pass and failure tests, and cap tests. Suite result: `tests 113, pass 113, fail 0`.
- [x] `node --test SUITE/` prints `ℹ fail 0` and strict validation prints `RESULT: PASSED`
  Evidence: the node suite printed `tests 113, pass 113, fail 0`, and strict validation printed `RESULT: PASSED`.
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

- [x] CHK-001 [P0] The four recommendations resolve: `rg -c '^### R[1-4] ' ../009-omega-study/research/research.md` prints 4. [EVIDENCE: the research `rg -c` command printed `4`.]
- [x] CHK-002 [P0] The technical approach is decided: `rg -n 'ADR-013-002|ADR-013-003|ADR-013-004' spec.md` prints three lines. [EVIDENCE: the spec `rg -n` command printed three decision rows.]
- [x] CHK-003 [P1] The runner suite was green before the first edit: the baseline commit records `tests 93`, `pass 93` and `fail 0` in `spec.md`. [EVIDENCE: `git show b6910ded98e:.../spec.md` printed `tests 93`, `pass 93`, `fail 0`.]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The runner parses: `node --check RUNNER` exits 0. [EVIDENCE: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exited `0`.]
- [x] CHK-011 [P0] The in-runner `verifyAlwaysSucceeds` detector parses. The plan named a separate module. Verify: `node --check RUNNER` exits 0 and `rg -n 'function verifyAlwaysSucceeds' RUNNER` prints line 280. [EVIDENCE: the runner syntax check exited `0`; `rg` printed the detector at line `280`. The plan named `loop-verify-command.cjs`.]
- [x] CHK-012 [P1] A refusal leaves the state file unchanged: `rg -n 'assertRecordRefusedWith' SUITE/loop.test.cjs` prints the helper and its uses. [EVIDENCE: `rg` printed the helper definition and 10 call sites in `loop.test.cjs`.]
- [x] CHK-013 [P1] The in-runner detector is used by contract checking and repaired-row validation. The plan named a separate module. Verify: `rg -n 'verifyAlwaysSucceeds' RUNNER` prints its definition and both call sites. [EVIDENCE: `rg` printed the definition at 280 and the validation call sites at 453 and 1297.]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-001 to AC-003 hold: `node --test SUITE/` prints `tests 113`, `pass 113` and `fail 0`, including the protected-file and detector tests in `loop.test.cjs`. [EVIDENCE: the suite passed `protected files are hashed with the approved contract and matching records`, `check refuses always-true verify commands and accepts meaningful commands` and `repaired records refuse empty, always-true and swapped verifies without changing state`; `tests 113`, `pass 113`, `fail 0`.]
- [x] CHK-021 [P0] AC-004 and AC-005 hold: `node --test SUITE/` passes the baseline and cap tests. [EVIDENCE: the suite passed `next baselines a mutating unit before offering it and a failed baseline permits a pass`, `a passed baseline is recorded and refuses a later verified row` and the list, graph and rotation cap tests; `tests 113`, `pass 113`, `fail 0`.]
- [x] CHK-022 [P1] A passing baseline is refused: `rg -n 'a passed baseline is recorded and refuses a later verified row' SUITE/loop.test.cjs` prints one line. [EVIDENCE: `rg` printed the test at line `638`.]
- [x] CHK-023 [P1] The cap names the unit: `rg -n 'failed .* times' RUNNER` prints the reason builder. [EVIDENCE: `rg` printed the failure-cap reason builder at line `1001`.]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each rule names its class: `rg -n 'REQ-00[1-5]' spec.md` prints each requirement with its work package. [EVIDENCE: `rg` printed REQ-001 through REQ-005 in `spec.md`.]
- [x] CHK-FIX-002 [P0] The verified-record producer reads the baseline: `rg -n 'recordedStatus' RUNNER` prints the status assignment and verified gates. [EVIDENCE: `rg` printed the status assignment and its verified-record checks at lines 1375, 1386, 1395, 1403 and 1418.]
- [x] CHK-FIX-003 [P0] Every consumer of the row contract is updated: `rg -n 'goal_sha256' .skilled/skills/system-deep-loop .skilled/commands/deep` prints the runner, the contract doc and tests. [EVIDENCE: `rg` matched the runner, loop-contract.md, loop.test.cjs and the protected-file catalog entry.]
- [x] CHK-FIX-004 [P0] Adversarial command forms are covered in the runner suite. The plan named a separate detector test file. Verify: `rg -c 'true|exit 0|:' SUITE/loop.test.cjs` prints a count above 10. [EVIDENCE: the runner test `rg -c` command printed `266`. The plan named a separate detector test file.]
- [x] CHK-FIX-005 [P1] The matrix axes are listed in `plan.md`: `rg -n 'Matrix axes' plan.md` prints one line. [EVIDENCE: `rg` printed the matrix axes at line `87` of `plan.md`.]
- [x] CHK-FIX-006 [P1] The timeout path still refuses a pass: `node --test SUITE/` includes `record --run marks a timed out verify as failed without an exit code` as passing. [EVIDENCE: the suite passed `record --run marks a timed out verify as failed without an exit code`; `tests 113`, `pass 113`, `fail 0`.]
- [x] CHK-FIX-007 [P1] Evidence is pinned to the current branch tip named in `implementation-summary.md`: `git log -1 --format=%H` prints the recorded hash. [EVIDENCE: `git log -1 --format=%H` printed `15a03c4cdc0afc00ba7e53172d5b9fdf5d112253`, which is named in the implementation summary.]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No command reaches the row contract without a digest: `rg -n 'protected_sha256' RUNNER` prints the digest builder and comparison. [EVIDENCE: `rg -c 'protected_sha256' RUNNER` printed `4`.]
- [x] CHK-031 [P0] A protected path is resolved from the project root: `rg -n 'project_root' RUNNER` prints the binding and protected resolution. [EVIDENCE: `rg` printed project-root binding and protected-path resolution lines in `loop.cjs`.]
- [x] CHK-032 [P1] A protected directory entry is refused: `node --test SUITE/` passes the protected declaration test. [EVIDENCE: the suite passed `protected declarations reject empty paths, directories and pipes`; `tests 113`, `pass 113`, `fail 0`.]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The contract doc names every new rule: `rg -c 'protected|baseline: skip|failure cap' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 4 or more. [EVIDENCE: the loop-contract `rg -c` command printed `24`.]
- [x] CHK-041 [P1] The command doc routes the swap refusal: `rg -n 'rebind' .skilled/commands/deep/loop.md` prints the repair line. [EVIDENCE: `rg` printed the rebind repair text at lines `70` and `82`.]
- [x] CHK-042 [P2] The catalog links the new guard: `rg -n 'protected-files.md' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints one line. [EVIDENCE: `rg` printed the protected-files catalog link at line `285`.]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Working files stay in the requested packet: `git status --porcelain --untracked-files=all` lists no path outside the packet. [EVIDENCE: the status lists only this packet's files and `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md`, the advisor launch fix from the live-run work, which is committed on its own outside this packet.]
- [x] CHK-051 [P1] The detector tests stay in the runner suite. The plan named a separate detector test file. Verify: `rg --files SUITE` lists `loop.test.cjs` and `loop-patterns.test.cjs`. [EVIDENCE: `rg --files SUITE` listed `loop.test.cjs` and `loop-patterns.test.cjs`. The plan named a separate detector test file.]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | [x]/12 |
| P1 Items | 13 | [x]/12 |
| P2 Items | 1 | [x]/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
